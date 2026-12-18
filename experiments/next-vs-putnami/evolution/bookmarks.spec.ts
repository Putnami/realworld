import { test, expect } from '@playwright/test';
import { register, logout, generateUniqueUser } from '../../../specs/e2e/helpers/auth';
import { createArticle, generateUniqueArticle } from '../../../specs/e2e/helpers/articles';

test.describe('Bookmarks (evolution task)', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('bookmarks an article, lists it, and removes it', async ({ page }) => {
    const user = generateUniqueUser();
    await register(page, user.username, user.email, user.password);

    await page.goto('/bookmarks', { waitUntil: 'load' });
    await expect(page.locator('.article-preview')).toHaveText(['No bookmarks yet.']);

    const article = generateUniqueArticle();
    await createArticle(page, article);
    const articleUrl = page.url();

    const button = page.locator('[data-testid="bookmark-button"]');
    await expect(button).toHaveText(/^\s*Bookmark\s*$/);
    await button.click();
    await expect(button).toHaveText(/Unbookmark/);

    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('[data-testid="bookmark-button"]')).toHaveText(/Unbookmark/);

    await page.locator('.navbar .nav-link', { hasText: 'Bookmarks' }).click();
    await expect(page).toHaveURL(/\/bookmarks$/);
    await expect(page.locator('.article-preview')).toHaveCount(1);
    await expect(page.locator('.article-preview h1')).toHaveText(article.title);

    await page.goto(articleUrl, { waitUntil: 'load' });
    await page.locator('[data-testid="bookmark-button"]').click();
    await expect(page.locator('[data-testid="bookmark-button"]')).toHaveText(/^\s*Bookmark\s*$/);

    await page.goto('/bookmarks', { waitUntil: 'load' });
    await expect(page.locator('.article-preview')).toHaveText(['No bookmarks yet.']);
  });

  test('a signed-out visitor sees no bookmark button and is sent to login', async ({ page }) => {
    const user = generateUniqueUser();
    await register(page, user.username, user.email, user.password);
    await createArticle(page, generateUniqueArticle());
    const articleUrl = page.url();
    await logout(page);

    await page.goto(articleUrl, { waitUntil: 'load' });
    await expect(page.locator('.article-page')).toBeVisible();
    await expect(page.locator('[data-testid="bookmark-button"]')).toHaveCount(0);
    await expect(page.locator('.navbar .nav-link', { hasText: 'Bookmarks' })).toHaveCount(0);

    await page.goto('/bookmarks', { waitUntil: 'load' });
    await expect(page).toHaveURL(/\/login$/);
  });
});
