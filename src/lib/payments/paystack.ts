import crypto from 'crypto';

const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export interface InitializeTransactionResult {
  authorization_url: string;
  access_code: string;
  reference: string;
}

/**
 * Converts an amount to the smallest currency unit (kobo, cents, etc.)
 * Paystack expects amounts in kobo (multiply by 100).
 */
export function toSmallestUnit(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Initializes a Paystack transaction and returns the checkout URL.
 */
export async function initializeTransaction(
  email: string,
  amount: number, // in major currency unit (e.g. NGN, not kobo)
  currency: string,
  metadata: Record<string, unknown>,
  callbackUrl: string,
): Promise<InitializeTransactionResult> {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey) {
    throw new Error('PAYSTACK_SECRET_KEY is not configured');
  }

  const response = await fetch(`${PAYSTACK_BASE_URL}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      amount: toSmallestUnit(amount),
      currency: currency.toUpperCase(),
      metadata,
      callback_url: callbackUrl,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Paystack transaction initialization failed: ${response.status} ${errorBody}`);
  }

  const data = (await response.json()) as {
    status: boolean;
    message: string;
    data: InitializeTransactionResult;
  };

  if (!data.status) {
    throw new Error(`Paystack error: ${data.message}`);
  }

  return data.data;
}

/**
 * Verifies a Paystack webhook signature using HMAC-SHA512.
 * Uses timing-safe comparison to prevent timing attacks.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  const expectedSignature = crypto
    .createHmac('sha512', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  const receivedBuffer = Buffer.from(signature, 'hex');

  if (expectedBuffer.length !== receivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
}
