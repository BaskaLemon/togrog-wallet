'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * One key per payment attempt. Retrying the same attempt (double click, flaky network)
 * reuses the key, so the API returns the original result instead of charging again.
 * Created after mount so server and client render the same HTML.
 */
export function useIdempotencyKey() {
  const [key, setKey] = useState('');
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, set once after hydration
  useEffect(() => setKey(crypto.randomUUID()), []);
  const renew = useCallback(() => setKey(crypto.randomUUID()), []);
  return [key, renew] as const;
}
