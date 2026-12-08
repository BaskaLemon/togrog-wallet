import { expect, type Page } from '@playwright/test';
import pg from 'pg';

export const PASSWORD = 'correct-horse-battery';

export const uniqueEmail = (label: string) => `${label}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.mn`;

export const uniquePhone = () => String(80_000_000 + Math.floor(Math.random() * 9_999_999));

export async function register(page: Page, { name, email, phone }: { name: string; email: string; phone?: string }) {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  if (phone) await page.getByLabel('Phone (optional)').fill(phone);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create wallet' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

export async function signIn(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export async function topUp(page: Page, amount: number) {
  await page.goto('/top-up');
  await page.getByLabel('Amount (₮)').fill(String(amount));
  await page.getByRole('button', { name: 'Add money' }).click();
  await expect(page.getByRole('status')).toContainText('Added');
}

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  const client = new pg.Client({
    connectionString: process.env.TEST_DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/togrog_test',
  });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}
