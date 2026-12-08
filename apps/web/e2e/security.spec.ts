import { expect, test } from '@playwright/test';
import { PASSWORD, register, signIn, signOut, topUp, uniqueEmail } from './helpers';

// The API runs with its defaults here: transfers of 500,000 ₮ or more need the password.

test('a large transfer asks for the password and refuses a wrong one', async ({ page }) => {
  const friend = { name: 'Nomin Bat', email: uniqueEmail('nomin') };
  await register(page, friend);
  await signOut(page);

  await register(page, { name: 'Ganzorig Tuvshin', email: uniqueEmail('ganzo') });
  await topUp(page, 600_000);
  await page.goto('/send');
  await page.getByLabel('Recipient').fill(friend.email);

  await page.getByLabel('Amount (₮)').fill('499999');
  await expect(page.getByLabel('Your password')).toHaveCount(0);

  await page.getByLabel('Amount (₮)').fill('500000');
  await page.getByLabel('Your password').fill('not-my-password');
  await page.getByRole('button', { name: 'Send money' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'That password is not right' })).toBeVisible();

  await page.getByLabel('Your password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Send money' }).click();
  await expect(page.getByRole('status')).toContainText('Sent 500,000 ₮ to Nomin B.');
});

test('"Sign out everywhere" ends sessions in other browsers too', async ({ page, browser }) => {
  const email = uniqueEmail('everywhere');
  await register(page, { name: 'Two Devices', email });

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signIn(otherPage, email);

  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL(/\/login$/);

  // The other browser's refresh token is revoked: once its short-lived access cookie lapses, it's out.
  await other.clearCookies({ name: 'tg_access' });
  await otherPage.goto('/dashboard');
  await expect(otherPage).toHaveURL(/\/login/);
  await other.close();
});

test('pages are sent with security headers', async ({ request }) => {
  const res = await request.get('/');
  const headers = res.headers();
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-powered-by']).toBeUndefined();
});
