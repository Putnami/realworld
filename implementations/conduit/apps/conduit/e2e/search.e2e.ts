import { expect, type Page, test } from '@playwright/test';
import { generateUniqueUser, logout, register } from '../../../../../specs/e2e/helpers/auth';

/** Signs up in the browser and publishes the articles through the API, the last one the newest. */
async function publish(page: Page, titles: readonly string[]): Promise<string[]> {
  const user = generateUniqueUser();
  await register(page, user.username, user.email, user.password);
  const login = await page.request.post('/api/users/login', {
    data: { user: { email: user.email, password: user.password } },
  });
  const headers = { Authorization: `Token ${(await login.json()).user.token}` };
  const slugs: string[] = [];
  for (const title of titles) {
    const response = await page.request.post('/api/articles', {
      headers,
      data: { article: { title, description: 'd', body: 'b' } },
    });
    slugs.push((await response.json()).article.slug);
  }
  await page.request.post(`/api/articles/${slugs[0]}/comments`, { headers, data: { comment: { body: 'Nice' } } });
  return slugs;
}

const uniqueKey = () => `k${Date.now()}${Math.random().toString(36).slice(2, 8)}`;

test.describe('Search', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('searches from the navbar, changes the order and keeps the text', async ({ page }) => {
    const key = uniqueKey();
    await publish(page, [`${key} 100% first`, `${key} 100% second`, `${key} third`]);
    await logout(page);

    await page.goto('/', { waitUntil: 'load' });
    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.locator('.article-preview').first()).toBeVisible();

    const input = page.locator('[data-testid="search-input"]');
    const titles = page.locator('.article-preview h1');
    await input.fill(`${key} 100%`);
    await page.locator('[data-testid="search-submit"]').click();
    await expect(page).toHaveURL(`/search?q=${key}+100%25`);
    await expect(input).toHaveValue(`${key} 100%`);
    await expect(titles).toHaveText([`${key} 100% second`, `${key} 100% first`]);
    await expect(page.locator('[data-testid="sort-recent"]')).toHaveClass(/\bactive\b/);

    await page.locator('[data-testid="sort-popular"]').click();
    await expect(page).toHaveURL(/sort=popular/);
    await expect(titles).toHaveText([`${key} 100% first`, `${key} 100% second`]);
    await expect(input).toHaveValue(`${key} 100%`);
    await expect(page.locator('[data-testid="sort-popular"]')).toHaveClass(/\bactive\b/);
    await expect(page.locator('[data-testid="sort-recent"]')).not.toHaveClass(/\bactive\b/);

    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(input).toHaveValue('');

    await input.fill(`${key} nowhere`);
    await page.locator('[data-testid="search-submit"]').click();
    await expect(page.locator('[data-testid="search-empty"]')).toHaveText('No articles found.');
    await expect(page.locator('.article-preview')).toHaveCount(0);
  });

  test('pages through the results and comes back after a favorite', async ({ page }) => {
    const key = uniqueKey();
    await publish(
      page,
      Array.from({ length: 11 }, (_, i) => `${key} number ${i}`),
    );

    await page.goto(`/search?q=${key}&sort=popular`, { waitUntil: 'load' });
    await expect(page.locator('.article-preview')).toHaveCount(10);
    await expect(page.locator('.article-preview h1').first()).toHaveText(`${key} number 0`);
    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(page.locator('.article-preview h1')).toHaveText([`${key} number 1`]);
    await expect(page).toHaveURL(`/search?q=${key}&sort=popular&page=2`);
    await expect(page.locator('[data-testid="search-input"]')).toHaveValue(key);

    // The favorite makes it as popular as the first one, and newer: the last page now ends with another article.
    await page.locator('.article-preview .btn').click();
    await expect(page.locator('.article-preview h1')).toHaveText([`${key} number 2`]);
    await expect(page).toHaveURL(`/search?q=${key}&sort=popular&page=2`);
  });
});
