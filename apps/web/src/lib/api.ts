import 'server-only';
import { cookies, headers } from 'next/headers';
import { API_URL } from './config';
import { ACCESS_COOKIE, REFRESH_COOKIE, writeSessionCookies, type TokenPair } from './session-cookies';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

type Init = { method?: string; body?: unknown; token?: string | null; query?: Record<string, string | number | undefined> };

async function request<T>(path: string, init: Init = {}): Promise<T> {
  const url = new URL(API_URL + path);
  for (const [k, v] of Object.entries(init.query ?? {})) if (v !== undefined && v !== '') url.searchParams.set(k, String(v));

  // Pass the browser's IP along, so the API rate-limits each user rather than this server.
  const clientIp = (await headers()).get('x-forwarded-for');

  const res = await fetch(url, {
    method: init.method ?? 'GET',
    headers: {
      ...(clientIp ? { 'x-forwarded-for': clientIp } : {}),
      ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(init.token ? { authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store', // money data is always read fresh
  });

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  // A locked account explains itself; the general rate limit gets a generic message.
  if (res.status === 429 && data.code !== 'ACCOUNT_LOCKED') {
    throw new ApiError(429, 'Too many attempts. Wait a minute and try again.');
  }
  if (!res.ok) {
    const message = Array.isArray(data.message) ? data.message.join('. ') : (data.message ?? 'Something went wrong');
    throw new ApiError(res.status, message, data.code ?? data.errorCode);
  }
  return data as T;
}

/** Calls the API without a user (sign-in, sign-up, refresh). */
export const publicApi = request;

/** Calls the API as the signed-in user. For Server Components: a 401 means the session is gone. */
export async function api<T>(path: string, init: Omit<Init, 'token'> = {}): Promise<T> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) throw new ApiError(401, 'Not signed in');
  return request<T>(path, { ...init, token });
}

/**
 * For Server Actions, which may write cookies: if the access token expired since the
 * page loaded, spend the refresh token once and retry.
 */
export async function actionApi<T>(path: string, init: Omit<Init, 'token'> = {}): Promise<T> {
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value;
  try {
    if (!token) throw new ApiError(401, 'Not signed in');
    return await request<T>(path, { ...init, token });
  } catch (error) {
    const refreshToken = store.get(REFRESH_COOKIE)?.value;
    if (!(error instanceof ApiError) || error.status !== 401 || !refreshToken) throw error;
    const tokens = await request<TokenPair>('/auth/refresh', { method: 'POST', body: { refreshToken } });
    writeSessionCookies(store, tokens);
    return request<T>(path, { ...init, token: tokens.accessToken });
  }
}
