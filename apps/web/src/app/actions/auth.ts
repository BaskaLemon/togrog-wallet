'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { ApiError, publicApi } from '@/lib/api';
import { REFRESH_COOKIE, clearSessionCookies, writeSessionCookies, type TokenPair } from '@/lib/session-cookies';
import { safeNext, type FormState } from './form-state';

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name'),
  email: z.email('Enter a valid email'),
  phone: z
    .string()
    .trim()
    .regex(/^(\d{8})?$/, 'Phone must be 8 digits')
    .transform((v) => v || undefined),
  password: z.string().min(10, 'At least 10 characters'),
});

const fieldErrors = (error: z.ZodError) =>
  Object.fromEntries(error.issues.map((i) => [String(i.path[0]), i.message]));

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const tokens = await publicApi<TokenPair>('/auth/login', { method: 'POST', body: parsed.data });
    writeSessionCookies(await cookies(), tokens);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 429)) {
      return { error: error.message };
    }
    throw error;
  }
  redirect(safeNext(formData.get('next')));
}

export async function register(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    const tokens = await publicApi<TokenPair>('/auth/register', { method: 'POST', body: parsed.data });
    writeSessionCookies(await cookies(), tokens);
  } catch (error) {
    if (error instanceof ApiError && [400, 409, 429].includes(error.status)) return { error: error.message };
    throw error;
  }
  redirect('/dashboard');
}

export async function logout() {
  const store = await cookies();
  const refreshToken = store.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await publicApi('/auth/logout', { method: 'POST', body: { refreshToken } }).catch(() => undefined);
  }
  clearSessionCookies(store);
  redirect('/login');
}
