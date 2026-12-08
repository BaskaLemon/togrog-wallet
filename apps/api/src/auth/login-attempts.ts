import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import type { Env } from '../config/env.js';

/**
 * Per-account brute-force protection, on top of the per-IP rate limit.
 *
 * Failed passwords are already written to the audit log with the email that was tried, so the
 * lock is read from there: N failures for one email within the window, counted from that
 * email's last successful sign-in, locks it until the oldest failure ages out. Unknown emails
 * are counted the same way, so a lock never reveals whether an account exists.
 */
@Injectable()
export class LoginAttempts {
  private readonly maxFailures: number;
  private readonly windowMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    config: ConfigService<Env, true>,
  ) {
    this.maxFailures = config.get('LOGIN_MAX_FAILURES', { infer: true });
    this.windowMs = config.get('LOGIN_LOCK_MINUTES', { infer: true }) * 60_000;
  }

  /** Throws 429 ACCOUNT_LOCKED while the email is locked. Call before checking the password. */
  async assertNotLocked(email: string, now = new Date()): Promise<void> {
    const since = new Date(now.getTime() - this.windowMs);
    const [row] = await this.prisma.$queryRaw<{ failures: number; oldest: Date | null }[]>`
      SELECT count(*)::int AS failures, min(f.created_at) AS oldest
      FROM audit_logs f
      WHERE f.action = 'auth.login_failed'
        AND f.metadata->>'email' = ${email}
        AND f.created_at > greatest(${since}::timestamptz, coalesce((
          SELECT max(s.created_at) FROM audit_logs s
          WHERE s.action = 'auth.login' AND s.created_at > ${since}::timestamptz AND s.metadata->>'email' = ${email}
        ), '-infinity'::timestamptz))`;

    if (!row || row.failures < this.maxFailures || !row.oldest) return;
    const retryAfter = Math.max(1, Math.ceil((row.oldest.getTime() + this.windowMs - now.getTime()) / 1000));
    throw new HttpException(
      {
        message: `Too many wrong passwords. Try again in ${Math.ceil(retryAfter / 60)} minutes.`,
        code: 'ACCOUNT_LOCKED',
        retryAfter,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  recordFailure(email: string, actorId: string | null, reason: 'login' | 'step_up') {
    return this.audit.record({ action: 'auth.login_failed', actorId, metadata: { email, reason } });
  }

  recordSuccess(email: string, actorId: string) {
    return this.audit.record({ action: 'auth.login', actorId, metadata: { email } });
  }
}
