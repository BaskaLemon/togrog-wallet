import Link from 'next/link';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { formatMNT } from '@/lib/format';
import type { Wallet } from '@/lib/types';

export async function WalletSummary() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  const used = Math.min(100, Math.round((wallet.sentToday / wallet.dailyLimit) * 100));

  return (
    <div className="rounded-2xl bg-brand-900 p-6 text-white shadow-sm">
      <p className="text-sm text-brand-100">Available balance</p>
      <p className="amount mt-1 text-4xl font-bold tracking-tight" data-testid="balance">
        {formatMNT(wallet.balance)}
      </p>
      <div className="mt-6">
        <div className="flex justify-between text-xs text-brand-100">
          <span>Sent today {formatMNT(wallet.sentToday)}</span>
          <span>Daily limit {formatMNT(wallet.dailyLimit)}</span>
        </div>
        <div
          className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label="Daily limit used"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-emerald-300" style={{ width: `${used}%` }} />
        </div>
      </div>
      <div className="mt-6 flex gap-2">
        <Link href="/send" className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-50">
          Send money
        </Link>
        <Link href="/top-up" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
          Top up
        </Link>
      </div>
    </div>
  );
}

export function WalletSummarySkeleton() {
  return <div aria-label="Loading balance" className="h-56 animate-pulse rounded-2xl bg-brand-900/80" />;
}
