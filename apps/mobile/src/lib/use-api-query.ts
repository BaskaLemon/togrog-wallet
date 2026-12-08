import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ApiError } from './api';
import { useSession } from './session';

/** Loads data every time the screen comes into focus, so balances are never stale. */
export function useApiQuery<T>(path: string, query?: Record<string, string | number | undefined>) {
  const { api } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(query ?? {});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.request<T>(path, { query: JSON.parse(key) }));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server');
    } finally {
      setLoading(false);
    }
  }, [api, path, key]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { data, error, loading, reload: load };
}
