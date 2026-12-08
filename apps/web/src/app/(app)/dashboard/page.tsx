import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { Card, Skeleton } from '@/components/ui';
import { TransactionList } from '@/components/transaction-list';
import { WalletSummary, WalletSummarySkeleton } from '@/components/wallet-summary';
import type { HistoryItem, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'Home' };

async function RecentActivity() {
  const page = await guarded(() => api<Page<HistoryItem>>('/wallet/transactions', { query: { limit: 5 } }));
  return <TransactionList items={page.items} />;
}

export default function DashboardPage() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <Suspense fallback={<WalletSummarySkeleton />}>
        <WalletSummary />
      </Suspense>
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Recent activity</h2>
          <Link href="/history" className="text-sm font-medium text-brand-700 hover:underline">
            See all
          </Link>
        </div>
        <Suspense fallback={<div className="space-y-3 py-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>}>
          <RecentActivity />
        </Suspense>
      </Card>
    </div>
  );
}
