import { expect, test } from '@playwright/test';
import { createManyArticles, registerUserViaAPI } from '../../../../../specs/e2e/helpers/api';
import { generateUniqueUser, login } from '../../../../../specs/e2e/helpers/auth';

const input = '[data-testid="search-input"]';
const submit = '[data-testid="search-submit"]';
const recent = '[data-testid="sort-recent"]';
const popular = '[data-testid="sort-popular"]';

test.describe('Search', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('searches from the navbar, pages through the results and changes the order', async ({ page, request }) => {
    const user = generateUniqueUser();
    const token = await registerUserViaAPI(request, user);
    await createManyArticles(request, token, 12, 'searched');

    await page.goto('/', { waitUntil: 'load' });
    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.locator('.article-preview')).toHaveCount(10);

    await page.fill(input, user.username);
    await page.click(submit);
    await expect(page).toHaveURL(`/search?q=${user.username}`);
    await expect(page.locator(input)).toHaveValue(user.username);
    await expect(page.locator('.pagination .page-item')).toHaveCount(2);
    await expect(page.locator('.article-preview')).toHaveCount(10);
    await expect(page.locator(recent)).toHaveClass(/active/);

    await page.locator(popular).click();
    await expect(page).toHaveURL(`/search?q=${user.username}&sort=popular`);
    await expect(page.locator(popular)).toHaveClass(/active/);
    await expect(page.locator(recent)).not.toHaveClass(/active/);

    await page.locator('.pagination .page-link', { hasText: '2' }).click();
    await expect(page).toHaveURL(`/search?q=${user.username}&sort=popular&page=2`);
    await expect(page.locator('.article-preview')).toHaveCount(2);
    await expect(page.locator(input)).toHaveValue(user.username);

    await page.locator(recent).click();
    await expect(page).toHaveURL(`/search?q=${user.username}&sort=recent`);
    await expect(page.locator('.article-preview')).toHaveCount(10);

    await page.locator('.navbar .nav-link', { hasText: 'Search' }).click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.locator(input)).toHaveValue('');
  });

  test('a favorite moves an article up the popular order and comes back to it', async ({ page, request }) => {
    const user = generateUniqueUser();
    const token = await registerUserViaAPI(request, user);
    await createManyArticles(request, token, 2, 'searched');
    await login(page, user.email, user.password);

    const address = `/search?q=${user.username}&sort=popular`;
    await page.goto(address, { waitUntil: 'load' });
    const titles = page.locator('.article-preview h1');
    await expect(titles).toHaveCount(2);
    const [newest = '', oldest = ''] = await titles.allTextContents();
    await page.locator('.article-preview', { hasText: oldest }).locator('button').click();
    await expect(titles).toHaveText([oldest, newest]);
    await expect(page).toHaveURL(address);
  });

  test('keeps special characters and tells when nothing is found', async ({ page }) => {
    const text = `100% & "none" + ${Date.now()}`;
    await page.goto('/search', { waitUntil: 'load' });
    await page.fill(input, text);
    await page.click(submit);
    await expect(page.locator('[data-testid="search-empty"]')).toHaveText('No articles found.');
    await expect(page.locator('.article-preview')).toHaveCount(0);
    await expect(page.locator(input)).toHaveValue(text);
    expect(new URL(page.url()).searchParams.get('q')).toBe(text);
    await page.locator(popular).click();
    await expect(page).toHaveURL(/sort=popular/);
    expect(new URL(page.url()).searchParams.get('q')).toBe(text);
  });
});
