import { formatDateTime, formatMNT } from '@/lib/format';
import type { HistoryItem } from '@/lib/types';
import { cx } from './ui';

export function TransactionList({ items }: { items: HistoryItem[] }) {
  if (items.length === 0) {
    return <p className="py-8 text-center text-sm text-stone-500">No transactions yet. Top up to get started.</p>;
  }
  return (
    <ul className="divide-y divide-stone-100">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate font-medium">
              {item.type === 'TOP_UP' ? 'Top-up' : item.direction === 'in' ? `From ${item.counterparty}` : `To ${item.counterparty}`}
            </p>
            <p className="truncate text-sm text-stone-500">
              {formatDateTime(item.createdAt)}
              {item.note ? ` · ${item.note}` : ''}
            </p>
          </div>
          <div className="text-right">
            <p className={cx('amount font-semibold', item.direction === 'in' ? 'text-brand-700' : 'text-stone-900')}>
              {item.direction === 'in' ? '+' : '−'}
              {formatMNT(item.amount)}
            </p>
            <p className="amount text-xs text-stone-500">Balance {formatMNT(item.balanceAfter)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
