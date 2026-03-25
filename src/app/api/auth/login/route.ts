import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/db/schema/users';
import { verifyPassword } from '@/lib/auth/password';
import { signAccessToken, signRefreshToken, storeRefreshToken } from '@/lib/auth/jwt';
import { logAuditEvent } from '@/lib/audit';
import speakeasy from 'speakeasy';

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  totpCode: z.string().optional(),
});

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const MAX_FAILED_ATTEMPTS = 5;

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const userAgent = req.headers.get('user-agent') ?? 'unknown';

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { errors: [{ field: 'body', message: 'Invalid JSON' }] },
      { status: 422 },
    );
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    const errors = parsed.error.errors.map((e: z.ZodIssue) => ({
      field: e.path.join('.') || 'unknown',
      message: e.message,
    }));
    return NextResponse.json({ errors }, { status: 422 });
  }

  const { email, password, totpCode } = parsed.data;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  if (!user) {
    // Don't reveal whether the email exists
    await logAuditEvent({
      eventType: 'login_failed',
      actorId: null,
      metadata: { ip, userAgent, reason: 'user_not_found', email },
    });
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  // Check account lock
  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const secondsRemaining = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000);
    await logAuditEvent({
      eventType: 'login_failed',
      actorId: user.id,
      metadata: { ip, userAgent, reason: 'account_locked' },
    });
    return NextResponse.json(
      { error: 'Account temporarily locked', secondsRemaining },
      { status: 423 },
    );
  }

  // Verify password
  const passwordValid = await verifyPassword(password, user.passwordHash);
  if (!passwordValid) {
    const newFailedCount = user.failedLoginCount + 1;
    const shouldLock = newFailedCount >= MAX_FAILED_ATTEMPTS;
    const lockedUntil = shouldLock ? new Date(Date.now() + LOCK_DURATION_MS) : null;

    await db
      .update(users)
      .set({
        failedLoginCount: newFailedCount,
        lockedUntil: lockedUntil ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    await logAuditEvent({
      eventType: 'login_failed',
      actorId: user.id,
      metadata: { ip, userAgent, reason: 'invalid_password', failedCount: newFailedCount },
    });

    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }

  // Verify TOTP if user has 2FA enabled
  if (user.totpSecret) {
    if (!totpCode) {
      return NextResponse.json(
        { error: '2FA code required', requires2fa: true },
        { status: 401 },
      );
    }

    const valid = speakeasy.totp.verify({
      secret: user.totpSecret,
      encoding: 'base32',
      token: totpCode,
      window: 1,
    });

    if (!valid) {
      await logAuditEvent({
        eventType: 'login_failed',
        actorId: user.id,
        metadata: { ip, userAgent, reason: 'invalid_totp' },
      });
      return NextResponse.json({ error: 'Invalid 2FA code' }, { status: 401 });
    }
  }

  // Success — reset failed login count
  await db
    .update(users)
    .set({ failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  const accessToken = signAccessToken(user.id);
  const refreshToken = signRefreshToken(user.id);
  await storeRefreshToken(refreshToken, user.id);

  await logAuditEvent({
    eventType: 'login_success',
    actorId: user.id,
    metadata: { ip, userAgent },
  });

  return NextResponse.json(
    {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        emailVerified: user.emailVerified,
      },
    },
    { status: 200 },
  );
}
