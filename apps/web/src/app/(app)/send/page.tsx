import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Card, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { guarded } from '@/lib/dal';
import { formatMNT } from '@/lib/format';
import type { Wallet } from '@/lib/types';
import { SendFlow } from './send-form';

export const metadata: Metadata = { title: 'Send money' };

async function Available() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  const left = Math.max(0, wallet.dailyLimit - wallet.sentToday);
  return (
    <p className="text-sm text-stone-600">
      Balance <strong className="amount text-stone-900">{formatMNT(wallet.balance)}</strong> · You can still send{' '}
      <strong className="amount text-stone-900">{formatMNT(Math.min(left, wallet.balance))}</strong> today
    </p>
  );
}

async function Flow() {
  const wallet = await guarded(() => api<Wallet>('/wallet'));
  return <SendFlow stepUpThreshold={wallet.stepUpThreshold} />;
}

export default function SendPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Send money</h1>
        <Suspense fallback={<Skeleton className="mt-2 h-5 w-64" />}>
          <Available />
        </Suspense>
      </div>
      <Card>
        <Suspense fallback={<Skeleton className="h-80" />}>
          <Flow />
        </Suspense>
      </Card>
    </div>
  );
}
