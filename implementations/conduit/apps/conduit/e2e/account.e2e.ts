import { readFile } from 'node:fs/promises';
import { type APIRequestContext, expect, test } from '@playwright/test';
import { createArticleViaAPI, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { login } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

async function newUser(request: APIRequestContext) {
  const username = `leaver${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const user = { username, email: `${username}@example.com`, password: 'password123' };
  return { ...user, token: await registerUserViaAPI(request, user) };
}

test.describe('Leaving', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('downloads the export from the settings', async ({ page, request }) => {
    const user = await newUser(request);
    const slug = await createArticleViaAPI(request, user.token, { title: 'Mine', description: 'd', body: 'b' });
    await login(page, user.email, user.password);
    await page.goto('/settings', { waitUntil: 'load' });
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-data').click()]);
    expect(download.suggestedFilename()).toBe('conduit-export.json');
    const file = JSON.parse(await readFile(await download.path(), 'utf8'));
    const response = await request.get(`${API_BASE}/user/export`, {
      headers: { Authorization: `Token ${user.token}` },
    });
    expect(file).toEqual(await response.json());
    expect(file.export.articles[0].slug).toBe(slug);
    await expect(page).toHaveURL(/\/settings$/);
  });

  test('deletes the account with the right password only', async ({ page, request }) => {
    const user = await newUser(request);
    await login(page, user.email, user.password);
    await page.goto('/settings', { waitUntil: 'load' });
    await page.getByTestId('delete-password').fill('wrong-one');
    await page.getByTestId('delete-account').click();
    await expect(page.locator('.error-messages')).toHaveText('password is invalid');
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByTestId('delete-password').fill(user.password);
    await page.getByTestId('delete-account').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.navbar .nav-link', { hasText: 'Sign in' })).toBeVisible();
    await expect(page.locator('.navbar')).not.toContainText(user.username);
    expect((await page.context().cookies()).filter((cookie) => cookie.name === 'session')).toEqual([]);
    expect((await request.get(`${API_BASE}/profiles/${user.username}`)).status()).toBe(404);
  });
});
