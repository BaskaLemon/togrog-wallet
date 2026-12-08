'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { actionApi, ApiError } from '@/lib/api';
import { formatMNT } from '@/lib/format';
import type { MoveResult } from '@/lib/types';
import type { FormState } from './form-state';

const recipientSchema = z
  .string()
  .trim()
  .min(1, 'Enter an email or phone number')
  .transform((value) => (value.includes('@') ? { email: value.toLowerCase() } : { phone: value.replace(/\D/g, '') }))
  .refine((r) => 'email' in r || /^\d{8}$/.test(r.phone), 'Enter an email or an 8-digit phone number');

const amountSchema = z.coerce
  .number({ message: 'Enter an amount' })
  .int('Whole tögrög only')
  .positive('Enter an amount above zero');

/** Turns API errors into a message for the form; a lost session goes to the login page. */
function failure(error: unknown): FormState {
  if (error instanceof ApiError) {
    if (error.status === 401) redirect('/login');
    if (error.status < 500) return { error: error.message, code: error.code };
  }
  throw error;
}

export async function lookupRecipient(raw: string): Promise<{ name?: string; error?: string }> {
  const parsed = recipientSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  try {
    return await actionApi<{ name: string }>('/wallet/recipient', { query: parsed.data });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { error: 'No Tögrög wallet uses that email or phone' };
    return failure(error) ?? {};
  }
}

export async function sendMoney(_prev: FormState, formData: FormData): Promise<FormState> {
  const recipient = recipientSchema.safeParse(formData.get('recipient'));
  const amount = amountSchema.safeParse(formData.get('amount'));
  if (!recipient.success || !amount.success) {
    return {
      fieldErrors: {
        ...(recipient.success ? {} : { recipient: recipient.error.issues[0]!.message }),
        ...(amount.success ? {} : { amount: amount.error.issues[0]!.message }),
      },
    };
  }

  const note = String(formData.get('note') ?? '').trim() || undefined;
  const password = String(formData.get('password') ?? '') || undefined;
  const r = recipient.data;
  try {
    const result = await actionApi<MoveResult>('/wallet/transfers', {
      method: 'POST',
      body: {
        ...('email' in r ? { toEmail: r.email } : { toPhone: r.phone }),
        amount: amount.data,
        note,
        password,
        idempotencyKey: String(formData.get('idempotencyKey')),
      },
    });
    revalidatePath('/', 'layout');
    return { success: `Sent ${formatMNT(result.amount)}`, data: { ...result } };
  } catch (error) {
    return failure(error);
  }
}

export async function topUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const amount = amountSchema.safeParse(formData.get('amount'));
  if (!amount.success) return { fieldErrors: { amount: amount.error.issues[0]!.message } };
  try {
    const result = await actionApi<MoveResult>('/wallet/top-ups', {
      method: 'POST',
      body: { amount: amount.data, idempotencyKey: String(formData.get('idempotencyKey')) },
    });
    revalidatePath('/', 'layout');
    return { success: `Added ${formatMNT(result.amount)}`, data: { ...result } };
  } catch (error) {
    return failure(error);
  }
}
