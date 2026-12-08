/**
 * Pure money rules, kept free of Nest and Prisma so they are trivial to unit test.
 * Amounts are whole tögrög held as bigint, because JavaScript numbers lose precision past 2^53.
 */

export const MNT_MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

export type RejectReason =
  | 'SAME_ACCOUNT'
  | 'SENDER_FROZEN'
  | 'RECIPIENT_FROZEN'
  | 'INSUFFICIENT_FUNDS'
  | 'DAILY_LIMIT'
  | 'TOP_UP_DAILY_LIMIT';

export type TransferCheck = { ok: true } | { ok: false; reason: Exclude<RejectReason, 'TOP_UP_DAILY_LIMIT'> };
export type TopUpCheck = { ok: true } | { ok: false; reason: 'SENDER_FROZEN' | 'TOP_UP_DAILY_LIMIT' };

export interface TransferFacts {
  amount: bigint;
  senderAccountId: string;
  recipientAccountId: string;
  senderBalance: bigint;
  senderActive: boolean;
  recipientActive: boolean;
  sentToday: bigint;
  dailyLimit: bigint;
}

/** Decides whether a transfer may go ahead, given facts read under row locks. */
export function checkTransfer(f: TransferFacts): TransferCheck {
  if (f.senderAccountId === f.recipientAccountId) return { ok: false, reason: 'SAME_ACCOUNT' };
  if (!f.senderActive) return { ok: false, reason: 'SENDER_FROZEN' };
  if (!f.recipientActive) return { ok: false, reason: 'RECIPIENT_FROZEN' };
  if (f.senderBalance < f.amount) return { ok: false, reason: 'INSUFFICIENT_FUNDS' };
  if (f.sentToday + f.amount > f.dailyLimit) return { ok: false, reason: 'DAILY_LIMIT' };
  return { ok: true };
}

/** Decides whether a card top-up may go ahead, given the wallet's top-ups today read under its row lock. */
export function checkTopUp(f: { amount: bigint; active: boolean; toppedUpToday: bigint; dailyTopUpLimit: bigint }): TopUpCheck {
  if (!f.active) return { ok: false, reason: 'SENDER_FROZEN' };
  if (f.toppedUpToday + f.amount > f.dailyTopUpLimit) return { ok: false, reason: 'TOP_UP_DAILY_LIMIT' };
  return { ok: true };
}

/** Start of the current day in Ulaanbaatar (UTC+8, no daylight saving), as a UTC Date. */
export function startOfDayUlaanbaatar(now: Date): Date {
  const offsetMs = 8 * 60 * 60 * 1000;
  const local = new Date(now.getTime() + offsetMs);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - offsetMs);
}

/** Converts a database bigint to a JSON-safe number, refusing values that would lose precision. */
export function toSafeNumber(value: bigint): number {
  if (value > MNT_MAX_SAFE || value < -MNT_MAX_SAFE) {
    throw new RangeError(`Amount ${value} is outside the safe integer range`);
  }
  return Number(value);
}

/** Lock order for two accounts, so concurrent transfers in opposite directions can't deadlock. */
export function lockOrder(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}
