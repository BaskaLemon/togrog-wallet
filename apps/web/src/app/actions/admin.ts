'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { actionApi, ApiError } from '@/lib/api';
import type { FormState } from './form-state';

const schema = z.object({
  userId: z.uuid(),
  status: z.enum(['ACTIVE', 'FROZEN']),
  reason: z.string().trim().min(3, 'Give a reason (at least 3 characters)'),
});

export async function setUserStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  try {
    // The API checks the admin role itself; hiding the page is not the security boundary.
    await actionApi(`/admin/users/${parsed.data.userId}/status`, {
      method: 'PATCH',
      body: { status: parsed.data.status, reason: parsed.data.reason },
    });
    revalidatePath('/admin');
    return { success: parsed.data.status === 'FROZEN' ? 'Account frozen' : 'Account reactivated' };
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) return { error: error.message };
    throw error;
  }
}
