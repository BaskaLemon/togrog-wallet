import { createHash } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

/**
 * Rate limiting, in place of @nestjs/throttler. That package is CommonJS and require()s the
 * ESM-only Nest 12 packages, which Vercel's function runtime refuses, so the API could not start.
 * Counts are kept in memory per instance: enough to slow down guessing and scraping, not a quota.
 */

type Limit = { limit: number | (() => number); ttl: number };

const THROTTLE = 'togrog:throttle';
const SKIP_THROTTLE = 'togrog:skip-throttle';

/** The limit for a route when it sets none. */
export const DEFAULT_LIMIT: Limit = { limit: 120, ttl: 60_000 };

/** Overrides the limit for a controller or route, e.g. `@Throttle({ default: { limit: 5, ttl: 60_000 } })`. */
export const Throttle = (options: { default: Limit }) => SetMetadata(THROTTLE, options.default);

/** Turns rate limiting off for a controller or route. */
export const SkipThrottle = () => SetMetadata(SKIP_THROTTLE, true);

type TrackedRequest = {
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type Window = { count: number; resetAt: number };

/**
 * Allows `limit` requests per `ttl` window for each client and route, then answers 429 with
 * Retry-After until the window ends.
 */
@Injectable()
export class ClientThrottlerGuard implements CanActivate {
  private readonly windows = new Map<string, Window>();
  private nextSweep = 0;

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(SKIP_THROTTLE, targets)) return true;

    const rule = this.reflector.getAllAndOverride<Limit>(THROTTLE, targets) ?? DEFAULT_LIMIT;
    const limit = typeof rule.limit === 'function' ? rule.limit() : rule.limit;
    const http = context.switchToHttp();
    const req = http.getRequest<TrackedRequest>();
    const route = `${context.getClass().name}.${context.getHandler().name}`;
    const key = `${route}|${trackerFor(req)}`;

    const now = Date.now();
    this.sweep(now);
    let window = this.windows.get(key);
    if (!window || window.resetAt <= now) {
      window = { count: 0, resetAt: now + rule.ttl };
      this.windows.set(key, window);
    }
    window.count++;

    if (window.count > limit) {
      const retryAfter = Math.ceil((window.resetAt - now) / 1000);
      http.getResponse<{ setHeader(name: string, value: string): void }>().setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        { statusCode: HttpStatus.TOO_MANY_REQUESTS, message: 'Too many requests, try again shortly' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  /** Drops finished windows now and then, so the map can't grow without bound. */
  private sweep(now: number) {
    if (now < this.nextSweep) return;
    this.nextSweep = now + 60_000;
    for (const [key, window] of this.windows) if (window.resetAt <= now) this.windows.delete(key);
  }
}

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
export function trackerFor(req: TrackedRequest): string {
  const auth = req.headers.authorization;
  const bearer = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (bearer) return `session:${createHash('sha256').update(bearer).digest('hex').slice(0, 32)}`;

  const body = req.body as { email?: unknown } | undefined;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : null;
  const ip = req.ip ?? 'unknown';
  return email ? `${ip}|${email}` : ip;
}
