'use client';

import { useActionState, useState } from 'react';
import { topUp } from '@/app/actions/wallet';
import { Alert, Button, Field, Input, cx } from '@/components/ui';
import { useIdempotencyKey } from '@/components/use-idempotency-key';
import { formatMNT } from '@/lib/format';

const PRESETS = [10_000, 50_000, 100_000];

export function TopUpForm() {
  const [key, renewKey] = useIdempotencyKey();
  const [state, action, pending] = useActionState(async (prev: Parameters<typeof topUp>[0], fd: FormData) => {
    const result = await topUp(prev, fd);
    if (result?.success) renewKey();
    return result;
  }, undefined);
  const [amount, setAmount] = useState('');

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="idempotencyKey" value={key} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      {state?.success && <Alert tone="success">{state.success}. Your balance is updated.</Alert>}

      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setAmount(String(preset))}
            className={cx(
              'min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold',
              amount === String(preset) ? 'border-ink bg-ink text-paper' : 'border-stone-300 bg-white hover:bg-stone-100',
            )}
          >
            {formatMNT(preset)}
          </button>
        ))}
      </div>

      <Field label="Amount (₮)" error={state?.fieldErrors?.amount} hint="Up to 1,000,000 ₮ per top-up">
        <Input name="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>

      <p className="rounded-xl bg-stone-100 px-3 py-2 text-xs text-stone-600">
        Demo mode: no card is charged. A real version would hand off to a payment provider here and credit the wallet
        from its webhook.
      </p>

      <Button type="submit" variant="accent" disabled={pending || !key} className="w-full">
        {pending ? 'Adding…' : 'Add money'}
      </Button>
    </form>
  );
}
