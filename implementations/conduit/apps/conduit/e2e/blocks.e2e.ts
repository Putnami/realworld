import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { createArticleViaAPI, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { login } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

const blockButton = (page: Page) => page.locator('[data-testid="block-button"]');

async function newUser(request: APIRequestContext, prefix: string) {
  const username = `${prefix}${crypto.randomUUID().slice(0, 8)}`;
  const user = { username, email: `${username}@example.com`, password: 'password123' };
  return { ...user, token: await registerUserViaAPI(request, user) };
}

async function act(request: APIRequestContext, token: string, path: string, data?: unknown) {
  const response = await request.post(`${API_BASE}${path}`, { headers: { Authorization: `Token ${token}` }, data });
  expect(response.ok()).toBe(true);
}

test.describe('Blocks', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('blocks and unblocks from a profile page', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    const bob = await newUser(request, 'bob');
    const mine = await createArticleViaAPI(request, alice.token, { title: 'Mine', description: 'd', body: 'b' });
    await createArticleViaAPI(request, bob.token, { title: `By ${bob.username}`, description: 'd', body: 'b' });
    await act(request, bob.token, `/articles/${mine}/comments`, { comment: { body: 'Hello' } });

    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(page.locator('h4')).toHaveText(bob.username);
    await expect(blockButton(page)).toHaveCount(0);

    await login(page, alice.email, alice.password);
    await expect(page.locator('[data-testid="unread-count"]')).toHaveText('1');
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await expect(page.locator('h4')).toHaveText(alice.username);
    await expect(blockButton(page)).toHaveCount(0);

    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(page.locator('.article-preview')).toHaveCount(1);
    await expect(blockButton(page)).toHaveText('Block');
    await blockButton(page).click();
    await expect(blockButton(page)).toHaveText('Unblock');
    await expect(page.locator('.article-preview')).toHaveCount(0);
    await expect(page.locator('[data-testid="unread-count"]')).toHaveCount(0);

    await page.reload({ waitUntil: 'load' });
    await expect(blockButton(page)).toHaveText('Unblock');
    await blockButton(page).click();
    await expect(blockButton(page)).toHaveText('Block');
    await expect(page.locator('.article-preview')).toHaveCount(1);
    await expect(page.locator('[data-testid="unread-count"]')).toHaveText('1');
  });

  test('tells a blocked user what is refused, on the same page', async ({ page, request }) => {
    const alice = await newUser(request, 'alice');
    const bob = await newUser(request, 'bob');
    const title = `By ${alice.username}`;
    const slug = await createArticleViaAPI(request, alice.token, { title, description: 'd', body: 'b' });
    await act(request, alice.token, `/profiles/${bob.username}/block`);

    await login(page, bob.email, bob.password);
    for (const path of [`/profile/${alice.username}`, `/profile/${alice.username}/favorites`]) {
      await page.goto(path, { waitUntil: 'load' });
      await page.getByRole('button', { name: `Follow ${alice.username}` }).click();
      await expect(page.locator('.error-messages')).toHaveText('profile forbidden');
      await expect(page).toHaveURL(new RegExp(`${path}$`));
      await expect(page.locator('h4')).toHaveText(alice.username);
    }

    await page.goto(`/article/${slug}`, { waitUntil: 'load' });
    await page.locator('textarea[name="body"]').fill('Let me in');
    await page.getByRole('button', { name: 'Post Comment' }).click();
    await expect(page.locator('.error-messages')).toHaveText('article forbidden');
    await expect(page).toHaveURL(new RegExp(`/article/${slug}$`));
    await expect(page.locator('h1')).toHaveText(title);
    await expect(page.locator('.card-text')).toHaveCount(0);

    // A favorite refused from a list says so too.
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await page.locator('.article-preview button').click();
    await expect(page.locator('.error-messages')).toHaveText('article forbidden');
  });
});
