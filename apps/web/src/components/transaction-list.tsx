import { formatDateTime, formatMNT } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';
import { cx } from './ui';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export function TransactionList({ items }: { items: HistoryItem[] }) {
  if (items.length === 0) {
    return <p className="py-10 text-center text-sm text-stone-500">No transactions yet. Top up to get started.</p>;
  }
  return (
    <ul className="divide-y divide-stone-100">
      {items.map((item) => {
        const topUp = item.type === 'TOP_UP';
        const incoming = item.direction === 'in';
        return (
          <li key={item.id} className="flex items-center gap-4 py-3.5">
            <span
              aria-hidden
              className={cx(
                'grid size-11 flex-none place-items-center rounded-[14px] text-sm font-bold',
                topUp ? 'bg-saffron-50 text-saffron-900' : incoming ? 'bg-sky-50 text-sky' : 'bg-stone-50 text-ink',
              )}
            >
              {topUp ? '₮' : initials(item.counterparty)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">
                {topUp ? 'Top-up' : incoming ? `From ${item.counterparty}` : `To ${item.counterparty}`}
              </p>
              <p className="truncate text-[13px] text-stone-500">
                {formatDateTime(item.createdAt)}
                {item.note ? ` · ${item.note}` : ''}
              </p>
            </div>
            <div className="text-right">
              <p className={cx('amount whitespace-nowrap font-bold', incoming ? 'text-sky' : 'text-ink')}>
                {incoming ? '+' : '−'}
                {formatMNT(item.amount)}
              </p>
              <p className="amount hidden text-xs text-stone-500 sm:block">Balance {formatMNT(item.balanceAfter)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
