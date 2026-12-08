'use client';

import { useActionState, useState } from 'react';
import { setUserStatus } from '@/app/actions/admin';
import { Button, Input } from '@/components/ui';
import type { UserStatus } from '@/lib/types';

export function StatusForm({ userId, status, name }: { userId: string; status: UserStatus; name: string }) {
  const [state, action, pending] = useActionState(setUserStatus, undefined);
  const [open, setOpen] = useState(false);
  const next: UserStatus = status === 'ACTIVE' ? 'FROZEN' : 'ACTIVE';

  if (!open) {
    return (
      <Button type="button" variant={next === 'FROZEN' ? 'ghost' : 'secondary'} className="text-xs" onClick={() => setOpen(true)}>
        {next === 'FROZEN' ? 'Freeze' : 'Unfreeze'}
      </Button>
    );
  }

  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="status" value={next} />
      <Input name="reason" placeholder="Reason" aria-label={`Reason to ${next === 'FROZEN' ? 'freeze' : 'unfreeze'} ${name}`} className="w-40 py-1.5 text-sm" required />
      <Button type="submit" variant={next === 'FROZEN' ? 'danger' : 'primary'} className="px-3 py-1.5 text-xs" disabled={pending}>
        {pending ? '…' : 'Confirm'}
      </Button>
      <Button type="button" variant="ghost" className="px-2 py-1.5 text-xs" onClick={() => setOpen(false)}>
        Cancel
      </Button>
      {state?.error && <span role="alert" className="text-xs text-red-600">{state.error}</span>}
    </form>
  );
}
