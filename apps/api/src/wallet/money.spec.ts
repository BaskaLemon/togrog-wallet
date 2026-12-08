import { checkTopUp, checkTransfer, lockOrder, startOfDayUlaanbaatar, toSafeNumber, type TransferFacts } from './money.js';
import { maskName } from './wallet.service.js';

const base: TransferFacts = {
  amount: 1_000n,
  senderAccountId: 'a',
  recipientAccountId: 'b',
  senderBalance: 5_000n,
  senderActive: true,
  recipientActive: true,
  sentToday: 0n,
  dailyLimit: 10_000n,
};

describe('checkTopUp', () => {
  const t = { amount: 400n, active: true, toppedUpToday: 600n, dailyTopUpLimit: 1_000n };
  it('allows a top-up up to the exact daily cap', () => expect(checkTopUp(t)).toEqual({ ok: true }));
  it('refuses one tögrög past the cap', () =>
    expect(checkTopUp({ ...t, amount: 401n })).toEqual({ ok: false, reason: 'TOP_UP_DAILY_LIMIT' }));
  it('refuses a frozen wallet first', () =>
    expect(checkTopUp({ ...t, active: false, amount: 9_999n })).toEqual({ ok: false, reason: 'SENDER_FROZEN' }));
});

describe('checkTransfer', () => {
  it('allows a normal transfer', () => {
    expect(checkTransfer(base)).toEqual({ ok: true });
  });

  it.each<[string, Partial<TransferFacts>, string]>([
    ['to yourself', { recipientAccountId: 'a' }, 'SAME_ACCOUNT'],
    ['from a frozen account', { senderActive: false }, 'SENDER_FROZEN'],
    ['to a frozen account', { recipientActive: false }, 'RECIPIENT_FROZEN'],
    ['more than the balance', { amount: 5_001n }, 'INSUFFICIENT_FUNDS'],
    ['past the daily limit', { sentToday: 9_500n }, 'DAILY_LIMIT'],
  ])('rejects a transfer %s', (_label, change, reason) => {
    expect(checkTransfer({ ...base, ...change })).toEqual({ ok: false, reason });
  });

  it('allows spending the exact balance and hitting the exact limit', () => {
    expect(checkTransfer({ ...base, amount: 5_000n, sentToday: 5_000n })).toEqual({ ok: true });
  });

  it('checks freezes before funds, so a frozen user learns the real reason', () => {
    expect(checkTransfer({ ...base, senderActive: false, amount: 999_999n })).toEqual({
      ok: false,
      reason: 'SENDER_FROZEN',
    });
  });
});

describe('startOfDayUlaanbaatar', () => {
  it('uses UTC+8, so 23:30 UTC is already the next day in Ulaanbaatar', () => {
    const start = startOfDayUlaanbaatar(new Date('2026-12-07T23:30:00Z'));
    expect(start.toISOString()).toBe('2026-12-07T16:00:00.000Z'); // 2026-12-08 00:00 UB
  });

  it('keeps 15:59 UTC in the same Ulaanbaatar day', () => {
    const start = startOfDayUlaanbaatar(new Date('2026-12-08T15:59:00Z'));
    expect(start.toISOString()).toBe('2026-12-07T16:00:00.000Z');
  });
});

describe('toSafeNumber', () => {
  it('converts in-range values', () => {
    expect(toSafeNumber(123_456_789n)).toBe(123_456_789);
  });

  it('refuses values that would lose precision', () => {
    expect(() => toSafeNumber(2n ** 60n)).toThrow(RangeError);
  });
});

describe('lockOrder', () => {
  it('always locks the same account first, whichever direction the money goes', () => {
    expect(lockOrder('b', 'a')).toEqual(['a', 'b']);
    expect(lockOrder('a', 'b')).toEqual(['a', 'b']);
  });
});

describe('maskName', () => {
  it.each([
    ['Bat-Erdene Bold', 'Bat-Erdene B.'],
    ['Saraa', 'Saraa'],
    ['  Anu   Gan Ochir ', 'Anu O.'],
  ])('%s -> %s', (input, output) => {
    expect(maskName(input)).toBe(output);
  });
});
