import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiClient } from './api';
import { API_URL } from './config';
import { secureTokenStore } from './token-store';
import type { AuthResponse, User } from './types';

type Status = 'loading' | 'signedOut' | 'signedIn';

interface SessionValue {
  status: Status;
  user: User | null;
  api: ApiClient;
  signIn(email: string, password: string): Promise<void>;
  register(input: { fullName: string; email: string; phone?: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
  /** Revokes every session of this user, on every device, then signs out here. */
  signOutEverywhere(): Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);

  const api = useMemo(
    () =>
      new ApiClient(API_URL, secureTokenStore, fetch, () => {
        // The refresh token was rejected (expired, revoked, or the account was frozen).
        setUser(null);
        setStatus('signedOut');
      }),
    [],
  );

  // On launch, restore the session from secure storage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!(await secureTokenStore.get())) throw new Error('no session');
        const me = await api.request<User>('/me');
        if (!cancelled) {
          setUser(me);
          setStatus('signedIn');
        }
      } catch {
        if (!cancelled) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [api]);

  const start = useCallback(async (res: AuthResponse) => {
    await secureTokenStore.set({ accessToken: res.accessToken, refreshToken: res.refreshToken });
    setUser(res.user);
    setStatus('signedIn');
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) =>
      start(await api.request<AuthResponse>('/auth/login', { method: 'POST', body: { email, password }, auth: false })),
    [api, start],
  );

  const register = useCallback<SessionValue['register']>(
    async (input) => start(await api.request<AuthResponse>('/auth/register', { method: 'POST', body: input, auth: false })),
    [api, start],
  );

  const signOut = useCallback(async () => {
    const tokens = await secureTokenStore.get();
    if (tokens) {
      await api
        .request('/auth/logout', { method: 'POST', body: { refreshToken: tokens.refreshToken }, auth: false })
        .catch(() => undefined);
    }
    await secureTokenStore.clear();
    setUser(null);
    setStatus('signedOut');
  }, [api]);

  const signOutEverywhere = useCallback(async () => {
    await api.request('/me/sign-out-everywhere', { method: 'POST' }).catch(() => undefined);
    await signOut();
  }, [api, signOut]);

  const value = useMemo(
    () => ({ status, user, api, signIn, register, signOut, signOutEverywhere }),
    [status, user, api, signIn, register, signOut, signOutEverywhere],
  );
  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession must be used inside <SessionProvider>');
  return value;
}
