import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { users } from '@/db/schema/users';
import { hashPassword } from '@/lib/auth/password';
import { generateVerificationToken, storeVerificationToken } from '@/lib/auth/tokens';
import { getQueue, QUEUE_NAMES } from '@/lib/queue';

const passwordPolicy = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: passwordPolicy,
  displayName: z.string().min(1, 'Display name is required').max(100, 'Display name too long'),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { errors: [{ field: 'body', message: 'Invalid JSON' }] },
      { status: 422 },
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const errors = parsed.error.errors.map((e: z.ZodIssue) => ({
      field: e.path.join('.') || 'unknown',
      message: e.message,
    }));
    return NextResponse.json({ errors }, { status: 422 });
  }

  const { email, password, displayName } = parsed.data;

  // Check for duplicate email
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email.toLowerCase()))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }

  const passwordHash = await hashPassword(password);

  const [user] = await db
    .insert(users)
    .values({
      email: email.toLowerCase(),
      passwordHash,
      displayName,
      emailVerified: false,
    })
    .returning({ id: users.id, email: users.email, displayName: users.displayName });

  // Generate verification token and store in Redis
  const token = generateVerificationToken();
  await storeVerificationToken(token, user.id);

  // Enqueue verification email job
  const queue = getQueue(QUEUE_NAMES.EMAIL_VERIFICATION);
  await queue.add({ userId: user.id, email: user.email, token });

  return NextResponse.json(
    { message: 'Registration successful. Please check your email to verify your account.' },
    { status: 201 },
  );
}
