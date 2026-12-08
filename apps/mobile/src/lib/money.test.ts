import { formatMNT, parseAmount, parseRecipient } from './money';

describe('parseAmount', () => {
  it.each([
    ['12000', 12000],
    ['12,000', 12000],
    [' 3 500 ₮ ', 3500],
  ])('reads %p as %p', (input, value) => expect(parseAmount(input)).toBe(value));

  it.each(['', '0', '-5', '10.5', 'abc', '99999999999999999999'])('rejects %p', (input) =>
    expect(parseAmount(input)).toBeNull(),
  );
});

describe('parseRecipient', () => {
  it('reads an email, lower-cased', () => expect(parseRecipient(' Saraa@Mail.MN ')).toEqual({ toEmail: 'saraa@mail.mn' }));
  it('reads an 8-digit phone, ignoring spaces and dashes', () =>
    expect(parseRecipient('9911-2233')).toEqual({ toPhone: '99112233' }));
  it.each(['9911', 'not an email', 'a@b'])('rejects %p', (input) => expect(parseRecipient(input)).toBeNull());
});

describe('formatMNT', () => {
  it('groups thousands and adds the tögrög sign', () => expect(formatMNT(1250000)).toBe('1,250,000 ₮'));
});
