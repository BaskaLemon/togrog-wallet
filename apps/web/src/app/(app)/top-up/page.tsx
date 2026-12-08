import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { TopUpForm } from './top-up-form';

export const metadata: Metadata = { title: 'Top up' };

export default function TopUpPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold">Top up</h1>
      <Card>
        <TopUpForm />
      </Card>
    </div>
  );
}
