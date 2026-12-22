import { expect, test } from '@playwright/test';
import { registerUserViaAPI } from '../../../specs/e2e/helpers/api';
import { call, person } from './support';

test('searches from the navbar, and sorts by popularity', async ({ page, request }) => {
  const author = person('writer');
  const token = await registerUserViaAPI(request, author);
  const slugs: string[] = [];
  for (const title of ['Older', 'Newer']) {
    const { article } = await call(request, 'POST', '/articles', token, {
      article: { title: `${title} ${author.username}x`, description: 'd', body: 'b', tagList: [] },
    });
    slugs.push(article.slug);
  }
  await call(request, 'POST', `/articles/${slugs[0]}/comments`, token, { comment: { body: 'Nice' } });

  await page.goto('/', { waitUntil: 'load' });
  await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
  await expect(page).toHaveURL(/\/search$/);
  await expect(page.locator('.article-preview').first()).toBeVisible();

  const query = `${author.username.toUpperCase()}X`;
  await page.locator('[data-testid="search-input"]').fill(query);
  await page.locator('[data-testid="search-submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/search\\?(.*&)?q=${query}`));
  await expect(page.locator('[data-testid="search-input"]')).toHaveValue(query);
  const titles = page.locator('.article-preview h1');
  await expect(titles).toHaveText([/^Newer/, /^Older/]);
  await expect(page.locator('[data-testid="sort-recent"]')).toHaveClass(/active/);

  await page.locator('[data-testid="sort-popular"]').click();
  await expect(page).toHaveURL(/sort=popular/);
  await expect(page).toHaveURL(new RegExp(`q=${query}`));
  await expect(titles).toHaveText([/^Older/, /^Newer/]);
  await expect(page.locator('[data-testid="sort-popular"]')).toHaveClass(/active/);
  await expect(page.locator('[data-testid="sort-recent"]')).not.toHaveClass(/active/);

  await page.goto(`/search?q=${query}nothing`, { waitUntil: 'load' });
  await expect(page.locator('[data-testid="search-empty"]')).toHaveText('No articles found.');
  await expect(page.locator('.article-preview')).toHaveCount(0);
});

test('pages hold ten, and keep the text and the order', async ({ page, request }) => {
  const author = person('prolific');
  const token = await registerUserViaAPI(request, author);
  for (let i = 0; i < 11; i++) {
    await call(request, 'POST', '/articles', token, {
      article: { title: `Entry ${i}`, description: 'd', body: 'b', tagList: [] },
    });
  }
  await page.goto(`/search?q=${author.username}&sort=popular`, { waitUntil: 'load' });
  await expect(page.locator('.article-preview')).toHaveCount(10);
  await page.locator('.pagination .page-link', { hasText: '2' }).click();
  await expect(page.locator('.article-preview h1')).toHaveText(['Entry 0']);
  await expect(page).toHaveURL(/sort=popular/);
  await expect(page).toHaveURL(new RegExp(`q=${author.username}`));
});
