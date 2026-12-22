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

const items = (page: Page) => page.getByTestId('notification');
const unread = (page: Page) => page.getByTestId('unread-count');

test.describe('Notifications', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('lists what happened, and marks one, then all, as read', async ({ page, request }) => {
    const author = await newUser(request, 'author');
    const fan = await newUser(request, 'fan');
    const title = `Noticed ${author.username}`;
    const slug = await createArticleViaAPI(request, author.token, { title, description: 'd', body: 'b' });

    await login(page, author.email, author.password);
    const link = page.getByTestId('notifications-link');
    await expect(link).toHaveText('Notifications');
    await expect(unread(page)).toHaveCount(0);
    await link.click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.getByTestId('notifications-empty')).toHaveText('No notifications yet.');
    await expect(page.getByTestId('mark-all-read')).toHaveCount(0);

    await post(request, fan.token, `/profiles/${author.username}/follow`);
    await post(request, fan.token, `/articles/${slug}/favorite`);
    await post(request, fan.token, `/articles/${slug}/comments`, { comment: { body: 'Nice' } });

    await page.reload({ waitUntil: 'load' });
    await expect(page.getByTestId('notifications-empty')).toHaveCount(0);
    await expect(unread(page)).toHaveText('3');
    await expect(items(page)).toContainText([
      `${fan.username} commented on ${title}`,
      `${fan.username} favorited ${title}`,
      `${fan.username} followed you`,
    ]);
    await expect(items(page).nth(0).getByRole('link', { name: fan.username, exact: true })).toHaveAttribute(
      'href',
      `/profile/${fan.username}`,
    );
    await expect(items(page).nth(0).getByRole('link', { name: title })).toHaveAttribute('href', `/article/${slug}`);

    await items(page).nth(1).getByTestId('mark-read').click();
    await expect(items(page).nth(1)).toHaveAttribute('data-read', 'true');
    await expect(items(page).nth(1).getByTestId('mark-read')).toHaveCount(0);
    await expect(items(page).nth(0)).toHaveAttribute('data-read', 'false');
    await expect(unread(page)).toHaveText('2');

    await page.getByTestId('mark-all-read').click();
    await expect(unread(page)).toHaveCount(0);
    await expect(page.getByTestId('mark-all-read')).toHaveCount(0);
    await expect(page.getByTestId('mark-read')).toHaveCount(0);
    await expect(items(page)).toHaveCount(3);
  });

  test('shows 20 to a page, and stays on the page where one is marked', async ({ page, request }) => {
    const author = await newUser(request, 'author');
    const fan = await newUser(request, 'fan');
    const slug = await createArticleViaAPI(request, author.token, { title: 'Busy', description: 'd', body: 'b' });
    await post(request, fan.token, `/profiles/${author.username}/follow`);
    for (let i = 0; i < 20; i++) {
      await post(request, fan.token, `/articles/${slug}/comments`, { comment: { body: `Comment ${i}` } });
    }
    await login(page, author.email, author.password);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(items(page)).toHaveCount(20);
    await expect(unread(page)).toHaveText('21');

    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(page).toHaveURL(/\/notifications\?page=2$/);
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText(`${fan.username} followed you`);
    await page.getByTestId('mark-read').click();
    await expect(items(page)).toHaveAttribute('data-read', 'true');
    await expect(page).toHaveURL(/\/notifications\?page=2$/);
    await expect(unread(page)).toHaveText('20');
  });

  test('a signed-out visitor sees no link and is sent to login', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.getByTestId('notifications-link')).toHaveCount(0);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/login$/);
  });
});
