import type { Tokens } from './types';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Where tokens live between app launches. The app uses SecureStore; tests use memory. */
export interface TokenStore {
  get(): Promise<Tokens | null>;
  set(tokens: Tokens): Promise<void>;
  clear(): Promise<void>;
}

type Fetch = typeof fetch;

interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Record<string, string | number | undefined>;
  /** Defaults to true. Set false for sign-in and sign-up. */
  auth?: boolean;
}

/**
 * Talks to the Tögrög API. Attaches the access token, and when it has expired, spends the
 * refresh token once and retries. Concurrent 401s share a single refresh: the API rotates
 * refresh tokens and treats a second use of the same one as theft, which would sign the user out.
 */
export class ApiClient {
  private refreshing: Promise<Tokens | null> | null = null;

  constructor(
    private readonly baseUrl: string,
    private readonly store: TokenStore,
    private readonly fetchImpl: Fetch = fetch,
    private readonly onSessionExpired: () => void = () => {},
  ) {}

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const auth = options.auth ?? true;
    const tokens = auth ? await this.store.get() : null;
    if (auth && !tokens) throw new ApiError(401, 'Not signed in');

    const first = await this.send(path, options, tokens?.accessToken);
    if (first.status !== 401 || !auth) return this.parse<T>(first);

    const renewed = await this.refreshOnce(tokens!.refreshToken);
    if (!renewed) {
      await this.store.clear();
      this.onSessionExpired();
      throw new ApiError(401, 'Your session has ended. Please sign in again.');
    }
    return this.parse<T>(await this.send(path, options, renewed.accessToken));
  }

  private refreshOnce(refreshToken: string): Promise<Tokens | null> {
    this.refreshing ??= (async () => {
      try {
        const res = await this.send('/auth/refresh', { method: 'POST', body: { refreshToken } });
        if (!res.ok) return null;
        const data = (await res.json()) as Tokens;
        const tokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
        await this.store.set(tokens);
        return tokens;
      } catch {
        return null;
      } finally {
        this.refreshing = null;
      }
    })();
    return this.refreshing;
  }

  private send(path: string, options: RequestOptions, accessToken?: string) {
    const query = Object.entries(options.query ?? {})
      .filter(([, v]) => v !== undefined && v !== '')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    // Called as a plain function, not as this.fetchImpl(...): browsers throw "Illegal invocation"
    // when fetch runs with another object as `this`. React Native doesn't care, so only the web build broke.
    const doFetch = this.fetchImpl;
    return doFetch(`${this.baseUrl}${path}${query ? `?${query}` : ''}`, {
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  }

  private async parse<T>(res: Response): Promise<T> {
    if (res.status === 204) return undefined as T;
    const data = await res.json().catch(() => ({}));
    // A locked account explains itself; the general rate limit gets a generic message.
    if (res.status === 429 && data.code !== 'ACCOUNT_LOCKED') {
      throw new ApiError(429, 'Too many attempts. Wait a minute and try again.');
    }
    if (!res.ok) {
      const message = Array.isArray(data.message) ? data.message.join('. ') : (data.message ?? 'Something went wrong');
      throw new ApiError(res.status, message, data.code);
    }
    return data as T;
  }
}
