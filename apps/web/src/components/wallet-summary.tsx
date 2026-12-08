import Link from 'next/link';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { formatMNT } from '@/lib/format';
import type { Wallet } from '@/lib/types';

const number = new Intl.NumberFormat('en-US');

function Arrow() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

function Plus() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export async function WalletSummary() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  const used = Math.min(100, Math.round((wallet.sentToday / wallet.dailyLimit) * 100));
  const left = Math.max(0, wallet.dailyLimit - wallet.sentToday);

  return (
    <section aria-label="Balance" className="flex flex-col gap-7 rounded-3xl bg-ink p-8 text-paper">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-ink-muted">Available balance</span>
        <span className="text-xs font-semibold tracking-[0.08em] text-saffron">MNT WALLET</span>
      </div>
      <p className="amount font-display text-5xl font-bold leading-none tracking-tight sm:text-[56px]" data-testid="balance">
        {number.format(wallet.balance)}{' '}
        <span className="font-sans text-3xl font-semibold text-saffron">₮</span>
      </p>
      <div className="space-y-2.5">
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-[13px] text-ink-muted">
          <span>
            Sent today <b className="amount whitespace-nowrap font-semibold text-paper">{formatMNT(wallet.sentToday)}</b>
          </span>
          <span>
            Daily limit <b className="amount whitespace-nowrap font-semibold text-paper">{formatMNT(wallet.dailyLimit)}</b>
          </span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-ink-soft"
          role="progressbar"
          aria-label="Daily limit used"
          aria-valuenow={used}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="h-full rounded-full bg-saffron" style={{ width: `${used}%` }} />
        </div>
        <p className="text-[13px] text-ink-muted">
          <span className="amount">{formatMNT(left)}</span> left today · resets at midnight, Ulaanbaatar time
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:flex">
        <Link
          href="/send"
          aria-label="Send money"
          className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-saffron px-6 font-bold text-ink hover:bg-[#f5c56a]"
        >
          <Arrow />
          <span className="sm:hidden">Send</span>
          <span className="hidden sm:inline">Send money</span>
        </Link>
        <Link href="/top-up" className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-ink-soft px-6 font-semibold text-paper hover:bg-[#34405f]">
          <Plus />
          Top up
        </Link>
      </div>
    </section>
  );
}

export function WalletSummarySkeleton() {
  return <div aria-label="Loading balance" className="h-80 animate-pulse rounded-3xl bg-ink/85" />;
}

/** Real limits and protections, from the same wallet response. */
export async function WalletLimits() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  const topUpLeft = Math.max(0, wallet.dailyTopUpLimit - wallet.toppedUpToday);
  const rows: [string, string][] = [
    ['Can still send today', formatMNT(Math.min(Math.max(0, wallet.dailyLimit - wallet.sentToday), wallet.balance))],
    ['Can still top up today', formatMNT(topUpLeft)],
    ['Password asked from', formatMNT(wallet.stepUpThreshold)],
  ];
  return (
    <section aria-labelledby="limits" className="flex flex-col gap-5 rounded-3xl border border-stone-200 bg-white p-7">
      <h2 id="limits" className="text-lg font-semibold">
        Today&apos;s limits
      </h2>
      <dl className="space-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-4 border-b border-stone-100 pb-3 last:border-0 last:pb-0">
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="amount font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-3 rounded-2xl bg-sky-50 p-4">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1f56c7" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-px flex-none">
          <path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
        <p className="text-[13px] leading-relaxed text-stone-800">
          You always see the recipient&apos;s name before you confirm, and a retry on a bad connection never sends twice.
        </p>
      </div>
    </section>
  );
}
