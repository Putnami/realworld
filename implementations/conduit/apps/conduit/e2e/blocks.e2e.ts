import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { createArticleViaAPI, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { login } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

async function newUser(request: APIRequestContext, prefix: string) {
  const username = `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 8)}`;
  const user = { username, email: `${username}@example.com`, password: 'password123' };
  return { ...user, token: await registerUserViaAPI(request, user) };
}

async function post(request: APIRequestContext, token: string, path: string, data?: unknown) {
  const response = await request.post(`${API_BASE}${path}`, { headers: { Authorization: `Token ${token}` }, data });
  expect(response.ok()).toBe(true);
}

const button = (page: Page) => page.getByTestId('block-button');

test.describe('Blocking a user', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('blocks and unblocks from the profile page', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    const bob = await newUser(request, 'bob');
    const title = `Unwelcome ${bob.username}`;
    const slug = await createArticleViaAPI(request, bob.token, { title, description: 'd', body: 'b' });
    await post(request, alice.token, `/profiles/${bob.username}/follow`);

    await login(page, alice.email, alice.password);
    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(button(page)).toHaveText('Block');
    await expect(page.locator('.article-preview h1')).toHaveText([title]);
    await button(page).click();
    await expect(button(page)).toHaveText('Unblock');
    await expect(page.locator('.article-preview')).toHaveCount(0);
    await expect(page.locator('.user-info').getByRole('button', { name: `Follow ${bob.username}` })).toBeVisible();

    await page.reload({ waitUntil: 'load' });
    await expect(button(page)).toHaveText('Unblock');
    await page.goto(`/article/${slug}`, { waitUntil: 'load' });
    await expect(page.locator('.article-page h1')).toHaveText(title);

    await page.goto(`/profile/${bob.username}/favorites`, { waitUntil: 'load' });
    await button(page).click();
    await expect(button(page)).toHaveText('Block');
    await expect(page).toHaveURL(new RegExp(`/profile/${bob.username}/favorites$`));
    await page.reload({ waitUntil: 'load' });
    await expect(button(page)).toHaveText('Block');
    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(page.locator('.article-preview h1')).toHaveText([title]);
  });

  test('tells a blocked user why a follow and a comment are refused', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    const bob = await newUser(request, 'bob');
    const slug = await createArticleViaAPI(request, alice.token, { title: 'Hers', description: 'd', body: 'b' });
    await post(request, alice.token, `/profiles/${bob.username}/block`);

    await login(page, bob.email, bob.password);
    const follow = page.locator('.user-info').getByRole('button', { name: `Follow ${alice.username}` });
    for (const path of [`/profile/${alice.username}`, `/profile/${alice.username}/favorites`]) {
      await page.goto(path, { waitUntil: 'load' });
      await follow.click();
      await expect(page.locator('.error-messages')).toHaveText('profile forbidden');
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(follow).toBeVisible();
    }

    await page.goto(`/article/${slug}`, { waitUntil: 'load' });
    await page.locator('textarea[name="body"]').fill('Let me in');
    await page.getByRole('button', { name: 'Post Comment' }).click();
    await expect(page.locator('.error-messages')).toHaveText('article forbidden');
    await expect(page).toHaveURL(new RegExp(`/article/${slug}$`));
    await expect(page.locator('.article-page h1')).toHaveText('Hers');
    await expect(page.locator('.card-text')).toHaveCount(0);
  });

  test('shows no button when signed out, nor on one’s own profile', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await expect(page.locator('.user-info h4')).toHaveText(alice.username);
    await expect(button(page)).toHaveCount(0);
    await login(page, alice.email, alice.password);
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await expect(page.locator('.user-info h4')).toHaveText(alice.username);
    await expect(button(page)).toHaveCount(0);
  });
});
