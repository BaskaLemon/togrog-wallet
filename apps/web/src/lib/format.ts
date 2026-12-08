const number = new Intl.NumberFormat('en-US');

/** 12500 -> "12,500 ₮" */
export const formatMNT = (amount: number) => `${number.format(amount)} ₮`;

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Ulaanbaatar',
});

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
