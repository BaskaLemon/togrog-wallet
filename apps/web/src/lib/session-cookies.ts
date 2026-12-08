// Shared by proxy.ts and server code. No 'server-only' here because the proxy imports it too.
export const ACCESS_COOKIE = 'tg_access';
export const REFRESH_COOKIE = 'tg_refresh';

/** Refresh a little early, so a token never expires halfway through a request. */
const EARLY_SECONDS = 30;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface CookieWriter {
  set(name: string, value: string, options: Record<string, unknown>): unknown;
}

const base = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
};

export function writeSessionCookies(store: CookieWriter, tokens: TokenPair) {
  store.set(ACCESS_COOKIE, tokens.accessToken, {
    ...base,
    maxAge: Math.max(tokens.expiresIn - EARLY_SECONDS, 1),
  });
  store.set(REFRESH_COOKIE, tokens.refreshToken, { ...base, maxAge: 60 * 60 * 24 * 30 });
}

export function clearSessionCookies(store: CookieWriter) {
  store.set(ACCESS_COOKIE, '', { ...base, maxAge: 0 });
  store.set(REFRESH_COOKIE, '', { ...base, maxAge: 0 });
}
