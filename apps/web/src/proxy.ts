import { NextResponse, type NextRequest } from 'next/server';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  clearSessionCookies,
  writeSessionCookies,
  type TokenPair,
} from './lib/session-cookies';

const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const PROTECTED = ['/dashboard', '/send', '/top-up', '/history', '/admin'];
const AUTH_PAGES = ['/login', '/register'];

const startsWithAny = (path: string, prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

async function refresh(refreshToken: string, clientIp: string | null): Promise<TokenPair | null> {
  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(clientIp ? { 'x-forwarded-for': clientIp } : {}) },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
    return res.ok ? ((await res.json()) as TokenPair) : null;
  } catch {
    return null;
  }
}

/**
 * Runs before every page. Keeps the session alive: when the short-lived access cookie has
 * expired but a refresh cookie remains, it trades the refresh token for a new pair and hands
 * the new access token to the page in the same request, so Server Components never see a 401.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hasAccess = request.cookies.has(ACCESS_COOKIE);
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (!hasAccess && refreshToken) {
    const tokens = await refresh(refreshToken, request.headers.get('x-forwarded-for'));
    if (tokens) {
      request.cookies.set(ACCESS_COOKIE, tokens.accessToken);
      request.cookies.set(REFRESH_COOKIE, tokens.refreshToken);
      const response = startsWithAny(pathname, AUTH_PAGES)
        ? NextResponse.redirect(new URL('/dashboard', request.url))
        : NextResponse.next({ request: { headers: request.headers } });
      writeSessionCookies(response.cookies, tokens);
      return response;
    }
    // The refresh token was expired, revoked or reused: the session is over.
    const response = startsWithAny(pathname, PROTECTED)
      ? NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname + search)}`, request.url))
      : NextResponse.next();
    clearSessionCookies(response.cookies);
    return response;
  }

  const signedIn = hasAccess;
  if (!signedIn && startsWithAny(pathname, PROTECTED)) {
    return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(pathname + search)}`, request.url));
  }
  if (signedIn && startsWithAny(pathname, AUTH_PAGES)) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)'],
};
