import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { Card, Skeleton } from '@/components/ui';
import { TransactionList } from '@/components/transaction-list';
import type { HistoryItem, Page } from '@/lib/types';

export const metadata: Metadata = { title: 'History' };

async function HistoryPage({ searchParams }: { searchParams: PageProps<'/history'>['searchParams'] }) {
  const { cursor } = await searchParams;
  const page = await guarded(() =>
    api<Page<HistoryItem>>('/wallet/transactions', {
      query: { limit: 20, cursor: typeof cursor === 'string' ? cursor : undefined },
    }),
  );
  return (
    <>
      <TransactionList items={page.items} />
      <div className="mt-4 flex justify-between text-sm">
        {cursor ? (
          <Link href="/history" className="font-medium text-brand-700 hover:underline">
            ← Newest
          </Link>
        ) : (
          <span />
        )}
        {page.nextCursor && (
          <Link href={`/history?cursor=${page.nextCursor}`} className="font-medium text-brand-700 hover:underline">
            Older →
          </Link>
        )}
      </div>
    </>
  );
}

export default function History(props: PageProps<'/history'>) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">History</h1>
      <Card>
        <Suspense fallback={<div className="space-y-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12" />)}</div>}>
          <HistoryPage searchParams={props.searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}
