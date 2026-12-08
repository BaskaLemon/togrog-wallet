'use client';

import { useActionState, useState, useTransition } from 'react';
import { lookupRecipient, sendMoney } from '@/app/actions/wallet';
import { Alert, Button, Field, Input } from '@/components/ui';
import { useIdempotencyKey } from '@/components/use-idempotency-key';
import { formatMNT } from '@/lib/format';

function SendForm({ onReset, stepUpThreshold }: { onReset: () => void; stepUpThreshold: number }) {
  const [key] = useIdempotencyKey();
  const [state, action, pending] = useActionState(sendMoney, undefined);
  const [recipient, setRecipient] = useState('');
  const [amount, setAmount] = useState('');
  // Large transfers need the password again; also shown if the API asks for it.
  const needsPassword =
    Number(amount) >= stepUpThreshold || state?.code === 'STEP_UP_REQUIRED' || state?.code === 'STEP_UP_FAILED';
  const [preview, setPreview] = useState<{ name?: string; error?: string }>({});
  const [checking, startCheck] = useTransition();

  const checkRecipient = () => {
    if (!recipient.trim()) return;
    startCheck(async () => setPreview(await lookupRecipient(recipient)));
  };

  if (state?.success) {
    const balance = state.data?.balance as number | null | undefined;
    return (
      <div className="space-y-4 text-center">
        <div aria-hidden className="mx-auto grid size-14 place-items-center rounded-full bg-saffron text-2xl font-bold text-ink">
          ✓
        </div>
        <Alert tone="success">
          {state.success} to {preview.name ?? recipient}.
          {state.data?.replayed ? ' (This payment had already gone through.)' : ''}
        </Alert>
        {typeof balance === 'number' && <p className="text-sm text-stone-600">New balance: {formatMNT(balance)}</p>}
        <Button
          type="button"
          variant="secondary"
          onClick={onReset}
        >
          Send another payment
        </Button>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="idempotencyKey" value={key} />
      {state?.error && <Alert tone="error">{state.error}</Alert>}

      <Field
        label="Recipient"
        error={state?.fieldErrors?.recipient ?? preview.error}
        hint={preview.name ? undefined : 'Their email or 8-digit phone number'}
      >
        <div className="flex gap-2">
          <Input
            name="recipient"
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              setPreview({});
            }}
            onBlur={checkRecipient}
            autoComplete="off"
            aria-invalid={!!(state?.fieldErrors?.recipient ?? preview.error)}
          />
          <Button type="button" variant="secondary" onClick={checkRecipient} disabled={checking || !recipient.trim()}>
            {checking ? 'Checking…' : 'Check'}
          </Button>
        </div>
      </Field>
      {preview.name && (
        <p className="-mt-3 rounded-xl bg-sky-50 px-3 py-2 text-sm text-[#1a47a6]" data-testid="recipient-name">
          Sending to <strong>{preview.name}</strong>
        </p>
      )}

      <Field label="Amount (₮)" error={state?.fieldErrors?.amount}>
        <Input
          name="amount"
          inputMode="numeric"
          placeholder="10000"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-invalid={!!state?.fieldErrors?.amount}
        />
      </Field>

      {needsPassword && (
        <Field label="Your password" hint={`Needed for ${formatMNT(stepUpThreshold)} or more, so nobody else can empty your wallet`}>
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
      )}

      <Field label="Note (optional)">
        <Input name="note" maxLength={140} placeholder="Lunch, rent, birthday…" />
      </Field>

      <Button type="submit" variant="accent" disabled={pending || !key} className="w-full">
        {pending ? 'Sending…' : 'Send money'}
      </Button>
    </form>
  );
}

/** Remounting the form gives every new payment a fresh idempotency key and a clean state. */
export function SendFlow({ stepUpThreshold }: { stepUpThreshold: number }) {
  const [attempt, setAttempt] = useState(0);
  return <SendForm key={attempt} stepUpThreshold={stepUpThreshold} onReset={() => setAttempt((n) => n + 1)} />;
}
