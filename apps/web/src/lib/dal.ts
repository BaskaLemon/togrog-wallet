import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { api, ApiError } from './api';
import type { User } from './types';

/**
 * Data access layer for Server Components. Every authenticated read goes through here,
 * so an expired or revoked session always ends at the login page instead of an error screen.
 */
export async function guarded<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect('/login');
    throw error;
  }
}

/** The signed-in user, fetched once per request (deduplicated across components). */
export const getCurrentUser = cache(() => guarded(() => api<User>('/me')));
