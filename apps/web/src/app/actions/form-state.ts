export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
  data?: Record<string, unknown>;
} | undefined;

/** Only allow redirects back into this app, never to another site. */
export function safeNext(value: FormDataEntryValue | null, fallback = '/dashboard'): string {
  const next = typeof value === 'string' ? value : '';
  return next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}
