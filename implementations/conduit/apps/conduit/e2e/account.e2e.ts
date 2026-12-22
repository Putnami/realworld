import { readFile } from 'node:fs/promises';
import { type APIRequestContext, expect, test } from '@playwright/test';
import { createArticleViaAPI, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { login } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

async function newUser(request: APIRequestContext, prefix: string) {
  const username = `${prefix}${crypto.randomUUID().slice(0, 8)}`;
  const user = { username, email: `${username}@example.com`, password: 'password123' };
  return { ...user, token: await registerUserViaAPI(request, user) };
}

test.describe('Account', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('downloads the export from the settings', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    const slug = await createArticleViaAPI(request, alice.token, { title: 'Mine', description: 'd', body: 'b' });
    await login(page, alice.email, alice.password);
    await page.goto('/settings', { waitUntil: 'load' });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('[data-testid="export-data"]').click(),
    ]);
    expect(download.suggestedFilename()).toBe('conduit-export.json');
    const data = JSON.parse(await readFile(await download.path(), 'utf8'));
    expect(data.export.user.username).toBe(alice.username);
    expect(data.export.articles).toMatchObject([{ slug }]);
    await expect(page).toHaveURL('/settings');
  });

  test('deletes the account with the right password only', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    await login(page, alice.email, alice.password);
    await page.goto('/settings', { waitUntil: 'load' });
    await page.locator('[data-testid="delete-password"]').fill('password124');
    await page.locator('[data-testid="delete-account"]').click();
    await expect(page.locator('.error-messages')).toHaveText('password is invalid');
    await expect(page).toHaveURL('/settings');

    await page.locator('[data-testid="delete-password"]').fill(alice.password);
    await page.locator('[data-testid="delete-account"]').click();
    await expect(page).toHaveURL('/');
    await expect(page.locator('a[href="/login"]')).toBeVisible();
    await expect(page.locator('a[href="/settings"]')).toHaveCount(0);
    expect((await page.context().cookies()).filter(({ name }) => name === 'session')).toEqual([]);
    expect((await request.get(`${API_BASE}/profiles/${alice.username}`)).status()).toBe(404);
  });
});
