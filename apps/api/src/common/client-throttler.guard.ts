import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

type TrackedRequest = {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

/**
 * Decides who a rate limit counts against.
 *
 * Keying only on IP breaks behind a server-side proxy: on Vercel the web app calls the API from
 * Vercel's own addresses, so every user would share one limit. Instead:
 * - a signed-in request counts against its session (a hash of the bearer token, never the token),
 * - a sign-in or sign-up counts against the IP and the email together,
 * - anything else counts against the IP.
 * Password guessing across IPs is stopped separately by the per-account lockout.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  protected override async getTracker(req: TrackedRequest): Promise<string> {
    return trackerFor(req);
  }
}

export function trackerFor(req: TrackedRequest): string {
  const auth = req.headers.authorization;
  const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (bearer) return `session:${createHash('sha256').update(bearer).digest('hex').slice(0, 32)}`;

  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : null;
  const ip = req.ip ?? 'unknown';
  return email ? `${ip}|${email}` : ip;
}
