const number = new Intl.NumberFormat('en-US');

/** 12500 -> "12,500 ₮" */
export const formatMNT = (amount: number) => `${number.format(amount)} ₮`;

/** Parses what a user typed ("12,500", " 3000 ") into whole tögrög, or null if it isn't one. */
export function parseAmount(input: string): number | null {
  const cleaned = input.replace(/[\s,₮]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** An email, or an 8-digit Mongolian phone number. */
export function parseRecipient(input: string): { toEmail: string } | { toPhone: string } | null {
  const value = input.trim();
  if (value.includes('@')) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? { toEmail: value.toLowerCase() } : null;
  const digits = value.replace(/\D/g, '');
  return /^\d{8}$/.test(digits) ? { toPhone: digits } : null;
}

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ulaanbaatar',
});

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
