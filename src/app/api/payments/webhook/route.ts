import { NextRequest, NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { contributions } from '@/db/schema/contributions';
import { projectWallets } from '@/db/schema/projectWallets';
import { campaigns } from '@/db/schema/campaigns';
import { boostPurchases } from '@/db/schema/boostPurchases';
import { subscriptions } from '@/db/schema/subscriptions';
import { users } from '@/db/schema/users';
import { getQueue, QUEUE_NAMES } from '@/lib/queue';
import { verifyWebhookSignature } from '@/lib/payments/paystack';

const PLATFORM_FEE_RATE = 0.04; // 4%

interface PaystackChargeEvent {
  event: string;
  data: {
    reference: string;
    amount: number; // in kobo (smallest unit)
    currency: string;
    status: string;
    customer: {
      email: string;
    };
    metadata?: {
      campaignId?: string;
      backerEmail?: string;
      anonymous?: boolean;
      backerUserId?: string;
      boostPurchaseId?: string;
      tier?: string;
      subscriptionId?: string;
      userId?: string;
      plan?: string;
    };
  };
}

// Always return 200 to Paystack — log errors internally
function ok() {
  return NextResponse.json({ received: true }, { status: 200 });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const signature = req.headers.get('x-paystack-signature');
  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    console.error('[webhook] PAYSTACK_SECRET_KEY is not configured');
    return ok();
  }

  // Read raw body for signature verification
  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch (err) {
    console.error('[webhook] Failed to read request body:', err);
    return ok();
  }

  // Verify signature
  if (!signature || !verifyWebhookSignature(rawBody, signature, secretKey)) {
    console.warn('[webhook] Invalid Paystack signature — discarding event');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  let event: PaystackChargeEvent;
  try {
    event = JSON.parse(rawBody) as PaystackChargeEvent;
  } catch (err) {
    console.error('[webhook] Failed to parse webhook body:', err);
    return ok();
  }

  const { event: eventType, data } = event;
  const { reference } = data;

  try {
    if (eventType === 'charge.success') {
      await handleChargeSuccess(reference, data);
    } else if (eventType === 'charge.failed') {
      await handleChargeFailed(reference);
    } else if (eventType === 'boost.confirmed') {
      await handleBoostConfirmed(reference, data);
    } else if (eventType === 'subscription.confirmed') {
      await handleSubscriptionConfirmed(reference, data);
    } else {
      // Unknown event — ignore gracefully
      console.log(`[webhook] Ignoring unhandled event type: ${eventType}`);
    }
  } catch (err) {
    console.error(`[webhook] Error processing event ${eventType} for reference ${reference}:`, err);
    // Still return 200 so Paystack doesn't retry
  }

  return ok();
}

async function handleChargeSuccess(
  reference: string,
  data: PaystackChargeEvent['data'],
): Promise<void> {
  // Idempotency check — skip if already processed
  const existing = await db.query.contributions.findFirst({
    where: eq(contributions.paymentReference, reference),
  });

  if (!existing) {
    console.warn(`[webhook] charge.success: no contribution found for reference ${reference}`);
    return;
  }

  if (existing.status !== 'pending') {
    console.log(`[webhook] charge.success: reference ${reference} already processed (status: ${existing.status}) — skipping`);
    return;
  }

  // Amount from Paystack is in kobo; convert back to major unit
  const grossAmount = data.amount / 100;
  const platformFee = Math.round(grossAmount * PLATFORM_FEE_RATE * 100) / 100;
  const netAmount = Math.round((grossAmount - platformFee) * 100) / 100;

  // Update contribution to confirmed
  await db
    .update(contributions)
    .set({
      status: 'confirmed',
      platformFee: String(platformFee),
      netAmount: String(netAmount),
    })
    .where(eq(contributions.paymentReference, reference));

  // Credit project wallet using SQL increment (no read-modify-write)
  await db
    .update(projectWallets)
    .set({
      balance: sql`${projectWallets.balance} + ${netAmount}`,
      totalReceived: sql`${projectWallets.totalReceived} + ${netAmount}`,
      updatedAt: new Date(),
    })
    .where(eq(projectWallets.campaignId, existing.campaignId));

  // Fetch campaign title for the receipt email
  let campaignTitle = 'Campaign';
  try {
    const campaign = await db.query.campaigns.findFirst({
      where: eq(campaigns.id, existing.campaignId),
    });
    if (campaign) campaignTitle = campaign.title;
  } catch (err) {
    console.warn('[webhook] Could not fetch campaign title for receipt:', err);
  }

  // Enqueue receipt email
  const emailQueue = getQueue(QUEUE_NAMES.EMAIL_RECEIPT);
  await emailQueue.add({
    contributionId: existing.id,
    backerEmail: existing.backerEmail,
    amount: grossAmount,
    currency: existing.currency,
    campaignTitle,
  });

  // TODO: Emit Socket.io event to campaign dashboard room for real-time update
  console.log(`[webhook] charge.success processed for reference ${reference}, net: ${netAmount} ${existing.currency}`);
}

async function handleChargeFailed(reference: string): Promise<void> {
  // Idempotency check
  const existing = await db.query.contributions.findFirst({
    where: eq(contributions.paymentReference, reference),
  });

  if (!existing) {
    console.warn(`[webhook] charge.failed: no contribution found for reference ${reference}`);
    return;
  }

  if (existing.status !== 'pending') {
    console.log(`[webhook] charge.failed: reference ${reference} already processed (status: ${existing.status}) — skipping`);
    return;
  }

  await db
    .update(contributions)
    .set({ status: 'failed' })
    .where(eq(contributions.paymentReference, reference));

  console.log(`[webhook] charge.failed processed for reference ${reference}`);
}

const BOOST_TIER_DURATION: Record<string, number> = {
  basic: 3,
  standard: 7,
  premium: 14,
};

async function handleBoostConfirmed(
  reference: string,
  data: PaystackChargeEvent['data'],
): Promise<void> {
  const boostPurchaseId = data.metadata?.boostPurchaseId;
  const tier = data.metadata?.tier;

  if (!boostPurchaseId) {
    console.warn(`[webhook] boost.confirmed: no boostPurchaseId in metadata for reference ${reference}`);
    return;
  }

  const boost = await db.query.boostPurchases.findFirst({
    where: eq(boostPurchases.id, boostPurchaseId),
  });

  if (!boost) {
    console.warn(`[webhook] boost.confirmed: boost purchase ${boostPurchaseId} not found`);
    return;
  }

  if (boost.status !== 'pending') {
    console.log(`[webhook] boost.confirmed: boost ${boostPurchaseId} already processed — skipping`);
    return;
  }

  const durationDays = tier ? (BOOST_TIER_DURATION[tier] ?? 3) : 3;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  await db
    .update(boostPurchases)
    .set({
      status: 'active',
      startsAt: now,
      expiresAt,
      paymentReference: reference,
    })
    .where(eq(boostPurchases.id, boostPurchaseId));

  console.log(`[webhook] boost.confirmed: boost ${boostPurchaseId} activated, expires ${expiresAt.toISOString()}`);
}

const SUBSCRIPTION_PLAN_DURATION: Record<string, number> = {
  monthly: 30,
  yearly: 365,
};

async function handleSubscriptionConfirmed(
  reference: string,
  data: PaystackChargeEvent['data'],
): Promise<void> {
  const subscriptionId = data.metadata?.subscriptionId;
  const plan = data.metadata?.plan;

  if (!subscriptionId) {
    console.warn(`[webhook] subscription.confirmed: no subscriptionId in metadata for reference ${reference}`);
    return;
  }

  const subscription = await db.query.subscriptions.findFirst({
    where: eq(subscriptions.id, subscriptionId),
  });

  if (!subscription) {
    console.warn(`[webhook] subscription.confirmed: subscription ${subscriptionId} not found`);
    return;
  }

  if (subscription.status === 'active') {
    console.log(`[webhook] subscription.confirmed: subscription ${subscriptionId} already active — skipping`);
    return;
  }

  const durationDays = plan ? (SUBSCRIPTION_PLAN_DURATION[plan] ?? 30) : 30;
  const now = new Date();
  const periodEnd = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);

  await db
    .update(subscriptions)
    .set({
      status: 'active',
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      paymentReference: reference,
    })
    .where(eq(subscriptions.id, subscriptionId));

  // Update user premium status
  await db
    .update(users)
    .set({
      premiumStatus: 'active',
      premiumExpiresAt: periodEnd,
      updatedAt: now,
    })
    .where(eq(users.id, subscription.creatorId));

  console.log(`[webhook] subscription.confirmed: subscription ${subscriptionId} activated, period ends ${periodEnd.toISOString()}`);
}
