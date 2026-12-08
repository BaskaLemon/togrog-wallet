import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Card, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { formatMNT } from '@/lib/format';
import type { Wallet } from '@/lib/types';
import { TopUpForm } from './top-up-form';

async function Remaining() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  const left = Math.max(0, wallet.dailyTopUpLimit - wallet.toppedUpToday);
  return (
    <p className="text-sm text-stone-600">
      You can add <strong className="amount text-stone-900">{formatMNT(left)}</strong> more today
    </p>
  );
}

export const metadata: Metadata = { title: 'Top up' };

export default function TopUpPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Top up</h1>
        <Suspense fallback={<Skeleton className="mt-2 h-5 w-56" />}>
          <Remaining />
        </Suspense>
      </div>
      <Card>
        <TopUpForm />
      </Card>
    </div>
  );
}
