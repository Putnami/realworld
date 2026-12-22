import { type APIRequestContext, expect, test } from '@playwright/test';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';
import { generateUniqueUser, login, logout, register } from '../../../../../specs/e2e/helpers/auth';

/** Calls the API as a user, and answers the JSON body. */
async function api(request: APIRequestContext, path: string, token?: string, data: unknown = {}) {
  const headers: Record<string, string> = token ? { Authorization: `Token ${token}` } : {};
  const response = await request.post(`${API_BASE}${path}`, { headers, data });
  expect(response.ok()).toBe(true);
  return response.json();
}

async function newUser(request: APIRequestContext) {
  const user = generateUniqueUser();
  const { user: registered } = await api(request, '/users', undefined, { user });
  return { ...user, token: registered.token as string };
}

async function newArticle(request: APIRequestContext, token: string, title: string): Promise<string> {
  const { article } = await api(request, '/articles', token, { article: { title, description: 'd', body: 'b' } });
  return article.slug;
}

test.describe('Notifications', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('lists what happened, and marks it as read', async ({ page, request }) => {
    const author = await newUser(request);
    const fan = await newUser(request);
    const slug = await newArticle(request, author.token, 'Told about');
    await login(page, author.email, author.password);

    const link = page.locator('.navbar .nav-link[data-testid="notifications-link"]');
    const unread = link.locator('[data-testid="unread-count"]');
    const items = page.locator('[data-testid="notification"]');
    await expect(link).toHaveText(/^\s*Notifications\s*$/);
    await expect(unread).toHaveCount(0);

    // The follow, favorite and comment come after the page was loaded: the link still shows them.
    await api(request, `/profiles/${author.username}/follow`, fan.token);
    await api(request, `/articles/${slug}/favorite`, fan.token);
    await api(request, `/articles/${slug}/comments`, fan.token, { comment: { body: 'Hello' } });
    await link.click();
    await expect(page).toHaveURL(/\/notifications$/);
    await expect(unread).toHaveText('3');
    await expect(items).toContainText([
      `${fan.username} commented on Told about`,
      `${fan.username} favorited Told about`,
      `${fan.username} followed you`,
    ]);
    await expect(items.nth(0).getByRole('link', { name: fan.username })).toHaveAttribute(
      'href',
      `/profile/${fan.username}`,
    );
    await expect(items.nth(0).getByRole('link', { name: 'Told about' })).toHaveAttribute('href', `/article/${slug}`);

    await items.nth(1).locator('[data-testid="mark-read"]').click();
    await expect(items.nth(1)).toHaveAttribute('data-read', 'true');
    await expect(items.nth(1).locator('[data-testid="mark-read"]')).toHaveCount(0);
    await expect(items.nth(0)).toHaveAttribute('data-read', 'false');
    await expect(unread).toHaveText('2');

    await page.locator('[data-testid="mark-all-read"]').click();
    await expect(page.locator('[data-testid="notification"][data-read="true"]')).toHaveCount(3);
    await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="mark-read"]')).toHaveCount(0);
    await expect(unread).toHaveCount(0);
  });

  test('shows 20 to a page, and stays on the page an item is read on', async ({ page, request }) => {
    const author = await newUser(request);
    const fan = await newUser(request);
    const slug = await newArticle(request, author.token, 'Much discussed');
    await api(request, `/articles/${slug}/favorite`, fan.token);
    for (let i = 0; i < 20; i++) {
      await api(request, `/articles/${slug}/comments`, fan.token, { comment: { body: `Comment ${i}` } });
    }
    await login(page, author.email, author.password);
    await page.goto('/notifications', { waitUntil: 'load' });
    const items = page.locator('[data-testid="notification"]');
    await expect(items).toHaveCount(20);
    await expect(page.locator('[data-testid="unread-count"]')).toHaveText('21');

    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(items).toHaveCount(1);
    await expect(items).toContainText(`${fan.username} favorited Much discussed`);
    await items.locator('[data-testid="mark-read"]').click();
    await expect(items).toHaveAttribute('data-read', 'true');
    await expect(page).toHaveURL(/\/notifications\?page=2$/);
    await expect(page.locator('[data-testid="unread-count"]')).toHaveText('20');
    await expect(page.locator('[data-testid="mark-all-read"]')).toBeVisible();
  });

  test('is empty for a new user, and sends a signed-out visitor to login', async ({ page }) => {
    const user = generateUniqueUser();
    await register(page, user.username, user.email, user.password);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(page.locator('[data-testid="notifications-empty"]')).toHaveText('No notifications yet.');
    await expect(page.locator('[data-testid="notification"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);

    await logout(page);
    await expect(page.locator('[data-testid="notifications-link"]')).toHaveCount(0);
    await page.goto('/notifications', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/login$/);
  });
});
