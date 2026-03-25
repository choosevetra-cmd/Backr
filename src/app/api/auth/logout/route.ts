import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { invalidateRefreshToken, getRefreshTokenUserId } from '@/lib/auth/jwt';
import { requireAuth } from '@/lib/auth/middleware';
import { logAuditEvent } from '@/lib/audit';

const logoutSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

function getClientIp(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown'
  );
}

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

  const parsed = logoutSchema.safeParse(body);
  if (!parsed.success) {
    const errors = parsed.error.errors.map((e: z.ZodIssue) => ({
      field: e.path.join('.') || 'unknown',
      message: e.message,
    }));
    return NextResponse.json({ errors }, { status: 422 });
  }

  const { refreshToken } = parsed.data;

  // Resolve userId from refresh token (or from access token if present)
  let actorId: string | null = null;
  const authCtx = requireAuth(req);
  if (authCtx) {
    actorId = authCtx.userId;
  } else {
    actorId = await getRefreshTokenUserId(refreshToken);
  }

  await invalidateRefreshToken(refreshToken);

  await logAuditEvent({
    eventType: 'logout',
    actorId,
    metadata: { ip, userAgent },
  });

  return NextResponse.json({ message: 'Logged out successfully' }, { status: 200 });
}
