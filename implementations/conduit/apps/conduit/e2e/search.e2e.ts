import { expect, type Page, test } from '@playwright/test';
import { generateUniqueUser, register } from '../../../../../specs/e2e/helpers/auth';

const byTestId = (page: Page, id: string) => page.locator(`[data-testid="${id}"]`);

/** Publishes articles of the signed-in user through the API, the last one the newest, and returns their slugs. */
async function publish(page: Page, titles: readonly string[]): Promise<string[]> {
  const slugs: string[] = [];
  for (const title of titles) {
    const response = await page.request.post('/api/articles', {
      data: { article: { title, description: 'd', body: 'b', tagList: [] } },
    });
    expect(response.status()).toBe(201);
    slugs.push((await response.json()).article.slug);
  }
  return slugs;
}

test.describe('Search', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('a signed-out visitor searches from the navbar', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.locator('.article-preview').first()).toBeVisible();
    await expect(byTestId(page, 'search-input')).toHaveValue('');

    await byTestId(page, 'search-input').fill('johndoe & nothing');
    await byTestId(page, 'search-submit').click();
    await expect(page).toHaveURL(/\/search\?q=johndoe(\+|%20)%26(\+|%20)nothing$/);
    await expect(byTestId(page, 'search-empty')).toHaveText('No articles found.');
    await expect(page.locator('.article-preview')).toHaveCount(0);
    await expect(byTestId(page, 'search-input')).toHaveValue('johndoe & nothing');

    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page.locator('.article-preview').first()).toBeVisible();
    await expect(byTestId(page, 'search-input')).toHaveValue('');
  });

  test('changes the order and the page, and keeps the text', async ({ page }) => {
    const user = generateUniqueUser();
    await register(page, user.username, user.email, user.password);
    const slugs = await publish(
      page,
      Array.from({ length: 11 }, (_, i) => `Article ${i}`),
    );
    expect((await page.request.post(`/api/articles/${slugs[0]}/favorite`)).ok()).toBe(true);

    await page.goto('/search', { waitUntil: 'load' });
    await byTestId(page, 'search-input').fill(user.username);
    await byTestId(page, 'search-submit').click();
    const titles = page.locator('.article-preview h1');
    await expect(titles).toHaveCount(10);
    await expect(titles.first()).toHaveText('Article 10');
    await expect(byTestId(page, 'sort-recent')).toHaveClass(/\bactive\b/);

    await byTestId(page, 'sort-popular').click();
    await expect(titles.first()).toHaveText('Article 0');
    await expect(byTestId(page, 'sort-popular')).toHaveClass(/\bactive\b/);
    await expect(byTestId(page, 'sort-recent')).not.toHaveClass(/\bactive\b/);
    await expect(byTestId(page, 'search-input')).toHaveValue(user.username);

    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(titles).toHaveText(['Article 1']);
    await expect(byTestId(page, 'sort-popular')).toHaveClass(/\bactive\b/);
    const address = new URL(page.url());
    expect(address.searchParams.get('q')).toBe(user.username);
    expect(address.searchParams.get('sort')).toBe('popular');

    await byTestId(page, 'sort-recent').click();
    await expect(titles.first()).toHaveText('Article 10');
    await expect(byTestId(page, 'search-input')).toHaveValue(user.username);
  });
});
