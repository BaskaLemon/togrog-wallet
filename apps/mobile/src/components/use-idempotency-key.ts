import { randomUUID } from 'expo-crypto';
import { useCallback, useState } from 'react';

/** One key per payment attempt: retries reuse it, so a flaky connection can't charge twice. */
export function useIdempotencyKey() {
  const [key, setKey] = useState(() => randomUUID());
  const renew = useCallback(() => setKey(randomUUID()), []);
  return [key, renew] as const;
}
