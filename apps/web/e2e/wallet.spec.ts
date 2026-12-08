import { expect, test } from '@playwright/test';
import { register, signIn, signOut, sql, topUp, uniqueEmail, uniquePhone } from './helpers';

test('a new user tops up, pays a friend by phone, and both see it', async ({ page }) => {
  const saraa = { name: 'Saraa Dorj', email: uniqueEmail('saraa'), phone: uniquePhone() };
  await register(page, saraa);
  await signOut(page);

  await register(page, { name: 'Bat-Erdene Bold', email: uniqueEmail('bat') });
  await expect(page.getByTestId('balance')).toHaveText('0 ₮');

  await topUp(page, 50_000);
  await page.goto('/dashboard');
  await expect(page.getByTestId('balance')).toHaveText('50,000 ₮');

  await page.getByRole('link', { name: 'Send money' }).click();
  await page.getByLabel('Recipient').fill(saraa.phone);
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByTestId('recipient-name')).toContainText('Saraa D.');

  await page.getByLabel('Amount (₮)').fill('12000');
  await page.getByLabel('Note (optional)').fill('Lunch at Modern Nomads');
  await page.getByRole('button', { name: 'Send money' }).click();
  await expect(page.getByRole('status')).toContainText('Sent 12,000 ₮ to Saraa D.');
  await expect(page.getByText('New balance: 38,000 ₮')).toBeVisible();

  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('To Saraa Dorj')).toBeVisible();
  await expect(page.getByText('Lunch at Modern Nomads')).toBeVisible();

  await signOut(page);
  await signIn(page, saraa.email);
  await expect(page.getByTestId('balance')).toHaveText('12,000 ₮');
  await expect(page.getByText('From Bat-Erdene Bold')).toBeVisible();
});

test('shows a clear error when the balance is too low', async ({ page }) => {
  const friend = { name: 'Anu Ganbold', email: uniqueEmail('anu') };
  await register(page, friend);
  await signOut(page);
  await register(page, { name: 'Tsetseg Bat', email: uniqueEmail('tsetseg') });

  await page.goto('/send');
  await page.getByLabel('Recipient').fill(friend.email);
  await page.getByLabel('Amount (₮)').fill('5000');
  await page.getByRole('button', { name: 'Send money' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Insufficient balance' })).toBeVisible();
});

test('protected pages send visitors to sign in and back again', async ({ page }) => {
  await page.goto('/history');
  await expect(page).toHaveURL(/\/login\?next=%2Fhistory$/);

  const email = uniqueEmail('return');
  await register(page, { name: 'Return Visitor', email });
  await signOut(page);

  await page.goto('/history');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('correct-horse-battery');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/history$/);
});

test('an expired access token is refreshed silently', async ({ page, context }) => {
  await register(page, { name: 'Long Session', email: uniqueEmail('session') });

  // Simulate the 15-minute access token running out: only the refresh cookie is left.
  await context.clearCookies({ name: 'tg_access' });
  await page.goto('/dashboard');

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId('balance')).toBeVisible();
  expect((await context.cookies()).some((c) => c.name === 'tg_access')).toBe(true);
});

test('tokens never reach browser JavaScript', async ({ page }) => {
  await register(page, { name: 'Cookie Check', email: uniqueEmail('cookie') });
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/tg_access|tg_refresh/);
});

test('an admin can freeze an account, and the frozen user is signed out', async ({ page, browser }) => {
  const victim = { name: 'Frozen Person', email: uniqueEmail('frozen') };
  const victimContext = await browser.newContext();
  const victimPage = await victimContext.newPage();
  await register(victimPage, victim);

  const adminEmail = uniqueEmail('admin');
  await register(page, { name: 'Admin Person', email: adminEmail });
  await sql(`UPDATE users SET role = 'ADMIN' WHERE email = $1`, [adminEmail]);
  await page.goto('/admin');
  await page.getByLabel('Search users').fill(victim.email);
  await page.getByLabel('Search users').press('Enter');

  const row = page.getByRole('row').filter({ hasText: victim.email });
  await row.getByRole('button', { name: 'Freeze' }).click();
  await row.getByLabel(/Reason to freeze/).fill('Suspicious activity');
  await row.getByRole('button', { name: 'Confirm' }).click();
  await expect(row.getByText('Frozen', { exact: true })).toBeVisible();
  await expect(page.getByText('“Suspicious activity”')).toBeVisible();

  // The frozen user's refresh token was revoked; once their access cookie lapses they're out.
  await victimContext.clearCookies({ name: 'tg_access' });
  await victimPage.goto('/dashboard');
  await expect(victimPage).toHaveURL(/\/login/);
  await victimContext.close();
});

test('customers see "not found" on the admin page, and no admin data', async ({ page }) => {
  await register(page, { name: 'Curious Customer', email: uniqueEmail('curious') });
  // The page streams, so the status line is sent before the role check runs; what matters
  // is that the content is the not-found page. The API also answers 403 to every admin call.
  await page.goto('/admin');
  await expect(page.getByText('This page could not be found.')).toBeVisible();
  await expect(page.getByText('Audit log')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Admin' })).toHaveCount(0);
});
