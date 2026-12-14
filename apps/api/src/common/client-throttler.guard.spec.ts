import { Controller, type ExecutionContext, type HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClientThrottlerGuard, SkipThrottle, Throttle, trackerFor } from './client-throttler.guard.js';

describe('trackerFor', () => {
  it('counts a signed-in request against its session, without storing the token', () => {
    const key = trackerFor({ ip: '10.0.0.1', headers: { authorization: 'Bearer secret-token' } });
    expect(key).toMatch(/^session:[0-9a-f]{32}$/);
    expect(key).not.toContain('secret-token');
  });

  it('gives two users behind the same proxy separate limits', () => {
    const a = trackerFor({ ip: '76.76.21.1', headers: { authorization: 'Bearer token-a' } });
    const b = trackerFor({ ip: '76.76.21.1', headers: { authorization: 'Bearer token-b' } });
    expect(a).not.toBe(b);
  });

  it('counts a sign-in against the IP and email together, case-insensitively', () => {
    const one = trackerFor({ ip: '76.76.21.1', headers: {}, body: { email: ' Bat@Togrog.mn ' } });
    expect(one).toBe('76.76.21.1|bat@togrog.mn');
    expect(trackerFor({ ip: '76.76.21.1', headers: {}, body: { email: 'saraa@togrog.mn' } })).not.toBe(one);
  });

  it('falls back to the IP', () => {
    expect(trackerFor({ ip: '203.0.113.5', headers: {}, body: undefined })).toBe('203.0.113.5');
    expect(trackerFor({ headers: {} })).toBe('unknown');
  });
});

describe('ClientThrottlerGuard', () => {
  @Controller()
  class Routes {
    @Throttle({ default: { limit: 2, ttl: 60_000 } })
    strict() {}
    open() {}
  }
  @SkipThrottle()
  @Controller()
  class Skipped {
    any() {}
  }

  const call = (guard: ClientThrottlerGuard, cls: new () => object, handler: string, ip = '203.0.113.5') => {
    const headers: Record<string, string> = {};
    const context = {
      getType: () => 'http',
      getClass: () => cls,
      getHandler: () => (cls.prototype as Record<string, unknown>)[handler],
      switchToHttp: () => ({
        getRequest: () => ({ ip, headers: {} }),
        getResponse: () => ({ setHeader: (name: string, value: string) => (headers[name] = value) }),
      }),
    } as unknown as ExecutionContext;
    try {
      return { allowed: guard.canActivate(context), headers };
    } catch (err) {
      return { allowed: false, status: (err as HttpException).getStatus(), headers };
    }
  };

  afterEach(() => vi.useRealTimers());

  it('answers 429 with Retry-After once a client passes the route limit, until the window ends', () => {
    vi.useFakeTimers();
    const guard = new ClientThrottlerGuard(new Reflector());
    expect(call(guard, Routes, 'strict').allowed).toBe(true);
    expect(call(guard, Routes, 'strict').allowed).toBe(true);
    const blocked = call(guard, Routes, 'strict');
    expect(blocked.status).toBe(429);
    expect(blocked.headers['Retry-After']).toBe('60');

    expect(call(guard, Routes, 'strict', '198.51.100.7').allowed).toBe(true); // another client
    expect(call(guard, Routes, 'open').allowed).toBe(true); // another route

    vi.advanceTimersByTime(60_000);
    expect(call(guard, Routes, 'strict').allowed).toBe(true);
  });

  it('uses the default limit when a route sets none, and skips routes marked SkipThrottle', () => {
    const guard = new ClientThrottlerGuard(new Reflector());
    for (let i = 0; i < 120; i++) expect(call(guard, Routes, 'open').allowed).toBe(true);
    expect(call(guard, Routes, 'open').status).toBe(429);
    for (let i = 0; i < 200; i++) expect(call(guard, Skipped, 'any').allowed).toBe(true);
  });
});
