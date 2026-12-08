import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { api } from '@/lib/api';
import { getCurrentUser, guarded } from '@/lib/dal';
import { formatDateTime, formatMNT } from '@/lib/format';
import { Badge, Card, Input, Skeleton } from '@/components/ui';
import type { AdminUser, AuditEntry, Page } from '@/lib/types';
import { StatusForm } from './status-form';

export const metadata: Metadata = { title: 'Admin' };

async function Users({ search }: { search?: string }) {
  const data = await guarded(() =>
    api<{ items: AdminUser[]; total: number }>('/admin/users', { query: { search, pageSize: 50 } }),
  );
  return (
    <div className="overflow-x-auto">
      <p className="mb-3 text-sm text-stone-500">{data.total} users</p>
      <table className="w-full text-left text-sm">
        <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
          <tr>
            <th className="py-2 pr-4 font-medium">User</th>
            <th className="py-2 pr-4 font-medium">Balance</th>
            <th className="py-2 pr-4 font-medium">Status</th>
            <th className="py-2 font-medium" />
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {data.items.map((u) => (
            <tr key={u.id}>
              <td className="py-3 pr-4">
                <p className="font-medium">
                  {u.fullName} {u.role === 'ADMIN' && <Badge tone="stone">Admin</Badge>}
                </p>
                <p className="text-stone-500">{u.email}{u.phone ? ` · ${u.phone}` : ''}</p>
              </td>
              <td className="amount py-3 pr-4">{formatMNT(u.balance)}</td>
              <td className="py-3 pr-4">
                <Badge tone={u.status === 'ACTIVE' ? 'green' : 'red'}>{u.status === 'ACTIVE' ? 'Active' : 'Frozen'}</Badge>
              </td>
              <td className="py-3 text-right">
                {u.role !== 'ADMIN' && <StatusForm userId={u.id} status={u.status} name={u.fullName} />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Audit() {
  const data = await guarded(() => api<Page<AuditEntry>>('/admin/audit-logs', { query: { limit: 15 } }));
  return (
    <ul className="divide-y divide-stone-100 text-sm">
      {data.items.map((e) => (
        <li key={e.id} className="py-2.5">
          <p>
            <code className="rounded bg-stone-100 px-1.5 py-0.5 text-xs">{e.action}</code>{' '}
            <span className="text-stone-600">by {e.actor?.email ?? 'anonymous'}</span>
          </p>
          <p className="text-xs text-stone-500">
            {formatDateTime(e.createdAt)}
            {e.metadata?.reason ? ` · “${String(e.metadata.reason)}”` : ''}
          </p>
        </li>
      ))}
    </ul>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<'/admin'>['searchParams'] }) {
  const user = await getCurrentUser();
  // Hide the page from customers. The API enforces the same rule on every call.
  if (user.role !== 'ADMIN') notFound();
  const { q } = await searchParams;
  const search = typeof q === 'string' ? q : undefined;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
      <Card>
        <form className="mb-4" role="search">
          <Input name="q" defaultValue={search} placeholder="Search by name, email or phone" aria-label="Search users" />
        </form>
        <Users search={search} />
      </Card>
      <Card>
        <h2 className="mb-2 font-semibold">Audit log</h2>
        <Audit />
      </Card>
    </div>
  );
}

export default function AdminPage(props: PageProps<'/admin'>) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <AdminContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
