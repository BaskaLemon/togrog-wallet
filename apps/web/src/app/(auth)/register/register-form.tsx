'use client';

import { useActionState } from 'react';
import { register } from '@/app/actions/auth';
import { Alert, Button, Field, Input } from '@/components/ui';

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, undefined);
  const err = state?.fieldErrors ?? {};

  return (
    <form action={action} className="space-y-4" noValidate>
      {state?.error && <Alert tone="error">{state.error}</Alert>}
      <Field label="Full name" error={err.fullName}>
        <Input name="fullName" autoComplete="name" required aria-invalid={!!err.fullName} />
      </Field>
      <Field label="Email" error={err.email}>
        <Input name="email" type="email" autoComplete="email" required aria-invalid={!!err.email} />
      </Field>
      <Field label="Phone (optional)" error={err.phone} hint="8 digits, so friends can pay you by phone">
        <Input name="phone" inputMode="numeric" autoComplete="tel-national" aria-invalid={!!err.phone} />
      </Field>
      <Field label="Password" error={err.password} hint="At least 10 characters">
        <Input name="password" type="password" autoComplete="new-password" required aria-invalid={!!err.password} />
      </Field>
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? 'Creating wallet…' : 'Create wallet'}
      </Button>
    </form>
  );
}
