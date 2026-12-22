import { readFile } from 'node:fs/promises';
import { expect, type Page, test } from '@playwright/test';
import { generateUniqueUser, login, register } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

async function openSettings(page: Page) {
  const user = generateUniqueUser();
  await register(page, user.username, user.email, user.password);
  await page.goto('/settings', { waitUntil: 'load' });
  return user;
}

test.describe('Account', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('downloads the export', async ({ page }) => {
    const user = await openSettings(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-testid="export-data"]').click(),
    ]);
    expect(download.suggestedFilename()).toBe('conduit-export.json');
    const data = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(data.export.user).toEqual({ username: user.username, email: user.email, bio: null, image: null });
    expect(data.export.articles).toEqual([]);
    await expect(page).toHaveURL(/\/settings$/);
  });

  test('deletes the account with the right password only', async ({ page, request }) => {
    const user = await openSettings(page);
    await page.locator('[data-testid="delete-password"]').fill('wrong-one');
    await page.locator('[data-testid="delete-account"]').click();
    await expect(page.locator('.error-messages')).toHaveText('password is invalid');
    await expect(page).toHaveURL(/\/settings$/);

    await page.locator('[data-testid="delete-password"]').fill(user.password);
    await page.locator('[data-testid="delete-account"]').click();
    await page.waitForURL('/');
    await expect(page.locator('a[href="/login"]')).toBeVisible();
    await expect(page.locator('a[href="/settings"]')).toHaveCount(0);

    const { username, email, password } = user;
    expect((await request.get(`${API_BASE}/profiles/${username}`)).status()).toBe(404);
    expect((await request.post(`${API_BASE}/users/login`, { data: { user: { email, password } } })).status()).toBe(401);
    // The username and the email are free again.
    expect((await request.post(`${API_BASE}/users`, { data: { user } })).status()).toBe(201);
    await login(page, email, password);
    await expect(page.locator(`a[href="/profile/${username}"]`).first()).toBeVisible();
  });
});
