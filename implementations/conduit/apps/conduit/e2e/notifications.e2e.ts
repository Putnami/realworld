import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { createArticleViaAPI, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { login, logout } from '../../../../../specs/e2e/helpers/auth';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';

const items = (page: Page) => page.locator('[data-testid="notification"]');
const unreadCount = (page: Page) => page.locator('[data-testid="unread-count"]');

async function newUser(request: APIRequestContext, prefix: string) {
  const username = `${prefix}${crypto.randomUUID().slice(0, 8)}`;
  const user = { username, email: `${username}@example.com`, password: 'password123' };
  return { ...user, token: await registerUserViaAPI(request, user) };
}

async function act(request: APIRequestContext, token: string, path: string, data?: unknown) {
  const response = await request.post(`${API_BASE}${path}`, { headers: { Authorization: `Token ${token}` }, data });
  expect(response.ok()).toBe(true);
}

test.describe('Notifications', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('lists what happened and marks it as read', async ({ page, request }) => {
    const author = await newUser(request, 'author');
    const fan = await newUser(request, 'fan');
    const title = `Notified ${author.username}`;
    const slug = await createArticleViaAPI(request, author.token, { title, description: 'd', body: 'b' });

    await login(page, author.email, author.password);
    const link = page.locator('.navbar .nav-link[data-testid="notifications-link"]');
    await expect(link).toHaveText('Notifications');
    await expect(unreadCount(page)).toHaveCount(0);
    await link.click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(page.locator('[data-testid="notifications-empty"]')).toHaveText('No notifications yet.');
    await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);

    await act(request, fan.token, `/profiles/${author.username}/follow`);
    await act(request, fan.token, `/articles/${slug}/favorite`);
    await act(request, fan.token, `/articles/${slug}/comments`, { comment: { body: 'Nice' } });

    // A client navigation brings the new count, with no reload.
    await page.locator('.navbar .nav-link', { hasText: 'Home' }).click();
    await expect(unreadCount(page)).toHaveText('3');
    await link.click();
    await expect(items(page)).toHaveCount(3);
    await expect(items(page).nth(0)).toContainText(`${fan.username} commented on ${title}`);
    await expect(items(page).nth(1)).toContainText(`${fan.username} favorited ${title}`);
    await expect(items(page).nth(2)).toContainText(`${fan.username} followed you`);
    await expect(page.locator('[data-testid="notifications-empty"]')).toHaveCount(0);
    await expect(items(page).nth(0).getByRole('link', { name: fan.username })).toHaveAttribute(
      'href',
      `/profile/${fan.username}`,
    );
    await expect(items(page).nth(0).getByRole('link', { name: title })).toHaveAttribute('href', `/article/${slug}`);

    await items(page).nth(1).locator('[data-testid="mark-read"]').click();
    await expect(items(page).nth(1)).toHaveAttribute('data-read', 'true');
    await expect(items(page).nth(1).locator('[data-testid="mark-read"]')).toHaveCount(0);
    await expect(items(page).nth(0)).toHaveAttribute('data-read', 'false');
    await expect(unreadCount(page)).toHaveText('2');

    await page.locator('[data-testid="mark-all-read"]').click();
    await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="notification"][data-read="true"]')).toHaveCount(3);
    await expect(unreadCount(page)).toHaveCount(0);

    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('[data-testid="notification"][data-read="true"]')).toHaveCount(3);
  });

  test('shows 20 notifications to a page and stays on the page when one is read', async ({ page, request }) => {
    const author = await newUser(request, 'author');
    const fan = await newUser(request, 'fan');
    const title = `Busy ${author.username}`;
    const slug = await createArticleViaAPI(request, author.token, { title, description: 'd', body: 'b' });
    await act(request, fan.token, `/profiles/${author.username}/follow`);
    for (let i = 0; i < 20; i++) {
      await act(request, fan.token, `/articles/${slug}/comments`, { comment: { body: `Comment ${i}` } });
    }

    await login(page, author.email, author.password);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(items(page)).toHaveCount(20);
    await expect(unreadCount(page)).toHaveText('21');
    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(items(page)).toHaveCount(1);
    await expect(items(page)).toContainText(`${fan.username} followed you`);
    await page.locator('[data-testid="mark-read"]').click();
    await expect(items(page)).toHaveAttribute('data-read', 'true');
    await expect(page).toHaveURL(/\/notifications\?page=2$/);
    await expect(unreadCount(page)).toHaveText('20');

    // The last page goes away with its only notification.
    const unfollowed = await request.delete(`${API_BASE}/profiles/${author.username}/follow`, {
      headers: { Authorization: `Token ${fan.token}` },
    });
    expect(unfollowed.ok()).toBe(true);
    await page.reload({ waitUntil: 'load' });
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(items(page)).toHaveCount(20);
  });

  test('a signed-out visitor has no link and is sent to login', async ({ page, request }) => {
    const user = await newUser(request, 'user');
    await login(page, user.email, user.password);
    await logout(page);
    await expect(page.locator('.navbar .nav-link', { hasText: 'Sign in' })).toBeVisible();
    await expect(page.locator('[data-testid="notifications-link"]')).toHaveCount(0);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/login$/);
  });
});
