import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { getCurrentUser, guarded } from '@/lib/dal';
import { Card, Skeleton } from '@/components/ui';
import { TransactionList } from '@/components/transaction-list';
import { WalletLimits, WalletSummary, WalletSummarySkeleton } from '@/components/wallet-summary';
import type { HistoryItem, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Home' };

const today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Ulaanbaatar' });
const hourInUlaanbaatar = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Ulaanbaatar' });

async function Greeting() {
  const user = await getCurrentUser();
  const now = new Date();
  const hour = Number(hourInUlaanbaatar.format(now));
  const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <div>
      <p className="text-sm text-stone-500">{today.format(now)}</p>
      <h1 className="mt-1 text-3xl font-bold sm:text-[34px]">
        {part}, {user.fullName.split(/\s+/)[0]}
      </h1>
    </div>
  );
}

async function RecentActivity() {
  const page = await guarded(() => api<Page<HistoryItem>>('/wallet/transactions', { query: { limit: 5 } }));
  return <TransactionList items={page.items} />;
}

export default function DashboardPage() {
  return (
    <div className="space-y-7">
      <Suspense fallback={<Skeleton className="h-16 w-72" />}>
        <Greeting />
      </Suspense>
      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Suspense fallback={<WalletSummarySkeleton />}>
          <WalletSummary />
        </Suspense>
        <Suspense fallback={<Skeleton className="h-80 rounded-3xl" />}>
          <WalletLimits />
        </Suspense>
      </div>
      <Card className="p-7">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Recent activity</h2>
          <Link href="/history" className="text-sm font-semibold text-ink underline-offset-4 hover:underline">
            See all history
          </Link>
        </div>
        <Suspense fallback={<div className="space-y-3 py-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>}>
          <RecentActivity />
        </Suspense>
      </Card>
    </div>
  );
}
