import { ApiClient, ApiError, type TokenStore } from './api';
import type { Tokens } from './types';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function memoryStore(initial: Tokens | null): TokenStore & { current: Tokens | null } {
  const store = {
    current: initial,
    get: async () => store.current,
    set: async (t: Tokens) => {
      store.current = t;
    },
    clear: async () => {
      store.current = null;
    },
  };
  return store;
}

/** A fake API: the access token "old" is expired, "new" works; refresh token "r1" rotates to "r2". */
function fakeApi() {
  const calls: string[] = [];
  const fetchImpl = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace('http://api', '');
    calls.push(path);
    if (path === '/auth/refresh') {
      const { refreshToken } = JSON.parse(String(init?.body));
      await new Promise((r) => setTimeout(r, 10)); // slow enough for requests to overlap
      return refreshToken === 'r1'
        ? json(200, { accessToken: 'new', refreshToken: 'r2', expiresIn: 900 })
        : json(401, { message: 'reused' });
    }
    const auth = (init?.headers as Record<string, string>)?.Authorization;
    if (auth !== 'Bearer new') return json(401, { message: 'invalid_token' });
    return json(200, { ok: path });
  });
  return { fetchImpl: fetchImpl as unknown as typeof fetch, calls };
}

describe('ApiClient', () => {
  it('refreshes an expired access token once and retries the request', async () => {
    const store = memoryStore({ accessToken: 'old', refreshToken: 'r1' });
    const { fetchImpl, calls } = fakeApi();
    const api = new ApiClient('http://api', store, fetchImpl);

    await expect(api.request('/wallet')).resolves.toEqual({ ok: '/wallet' });
    expect(calls).toEqual(['/wallet', '/auth/refresh', '/wallet']);
    expect(store.current).toEqual({ accessToken: 'new', refreshToken: 'r2' });
  });

  it('shares one refresh between requests that fail at the same time', async () => {
    // The API rotates refresh tokens and treats a reused one as theft, so two refreshes
    // with the same token would sign the user out. Only one may go out.
    const store = memoryStore({ accessToken: 'old', refreshToken: 'r1' });
    const { fetchImpl, calls } = fakeApi();
    const api = new ApiClient('http://api', store, fetchImpl);

    const results = await Promise.all([api.request('/wallet'), api.request('/me'), api.request('/wallet/transactions')]);

    expect(results).toHaveLength(3);
    expect(calls.filter((c) => c === '/auth/refresh')).toHaveLength(1);
  });

  it('ends the session when the refresh token is rejected', async () => {
    const store = memoryStore({ accessToken: 'old', refreshToken: 'revoked' });
    const { fetchImpl } = fakeApi();
    const onExpired = jest.fn();
    const api = new ApiClient('http://api', store, fetchImpl, onExpired);

    await expect(api.request('/wallet')).rejects.toMatchObject({ status: 401 });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(store.current).toBeNull();
  });

  it('does not attach or refresh tokens for sign-in', async () => {
    const store = memoryStore(null);
    const fetchImpl = jest.fn(async () => json(401, { message: 'Invalid email or password' }));
    const api = new ApiClient('http://api', store, fetchImpl as unknown as typeof fetch);

    await expect(api.request('/auth/login', { method: 'POST', body: {}, auth: false })).rejects.toThrow(
      'Invalid email or password',
    );
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('surfaces API error codes and joins validation messages', async () => {
    const store = memoryStore({ accessToken: 'new', refreshToken: 'r1' });
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(json(422, { message: 'Insufficient balance', code: 'INSUFFICIENT_FUNDS' }))
      .mockResolvedValueOnce(json(400, { message: ['amount: Too small', 'note: Too long'] }));
    const api = new ApiClient('http://api', store, fetchImpl);

    const first = await api.request('/wallet/transfers').catch((e) => e);
    expect(first).toBeInstanceOf(ApiError);
    expect(first).toMatchObject({ status: 422, code: 'INSUFFICIENT_FUNDS', message: 'Insufficient balance' });
    await expect(api.request('/wallet/transfers')).rejects.toThrow('amount: Too small. note: Too long');
  });

  it("shows a locked account's own message, but a generic one for the plain rate limit", async () => {
    const store = memoryStore(null);
    const fetchImpl = jest
      .fn()
      .mockResolvedValueOnce(json(429, { message: 'Too many wrong passwords. Try again in 15 minutes.', code: 'ACCOUNT_LOCKED' }))
      .mockResolvedValueOnce(json(429, { message: 'ThrottlerException: Too Many Requests' }));
    const api = new ApiClient('http://api', store, fetchImpl);
    const login = () => api.request('/auth/login', { method: 'POST', body: {}, auth: false });

    await expect(login()).rejects.toMatchObject({ status: 429, code: 'ACCOUNT_LOCKED', message: expect.stringContaining('15 minutes') });
    await expect(login()).rejects.toThrow('Too many attempts. Wait a minute and try again.');
  });

  it('calls the global fetch as a plain function, as browsers require', async () => {
    const realFetch = globalThis.fetch;
    // Browsers throw "Illegal invocation" when fetch runs with another object as `this`.
    globalThis.fetch = jest.fn(function (this: unknown) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      return Promise.resolve(json(200, { ok: true }));
    }) as unknown as typeof fetch;
    try {
      // Both ways the app can build a client: relying on the default, and passing fetch in.
      await expect(new ApiClient('http://api', memoryStore(null)).request('/health', { auth: false })).resolves.toEqual({ ok: true });
      await expect(
        new ApiClient('http://api', memoryStore(null), globalThis.fetch).request('/health', { auth: false }),
      ).resolves.toEqual({ ok: true });
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it('refuses to call authenticated routes with no saved session', async () => {
    const api = new ApiClient('http://api', memoryStore(null), jest.fn() as unknown as typeof fetch);
    await expect(api.request('/wallet')).rejects.toMatchObject({ status: 401 });
  });
});
