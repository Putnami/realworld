import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { registerUserViaAPI } from '../../../specs/e2e/helpers/api';
import { login } from '../../../specs/e2e/helpers/auth';
import { call, person } from './support';

test('exports the data, refuses a wrong password, then deletes the account', async ({ page, request }) => {
  const eve = person('eve');
  const token = await registerUserViaAPI(request, eve);
  const title = `By ${eve.username}`;
  const { article } = await call(request, 'POST', '/articles', token, {
    article: { title, description: 'd', body: 'b', tagList: [] },
  });
  await login(page, eve.email, eve.password);
  await page.goto('/settings', { waitUntil: 'load' });

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-testid="export-data"]').click(),
  ]);
  expect(download.suggestedFilename()).toBe('conduit-export.json');
  const saved = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(saved.export.user.username).toBe(eve.username);
  expect(saved.export.articles[0].slug).toBe(article.slug);

  await page.locator('[data-testid="delete-password"]').fill('wrong-one');
  await page.locator('[data-testid="delete-account"]').click();
  await expect(page.locator('.error-messages')).toContainText('password is invalid');
  await expect(page).toHaveURL(/\/settings$/);

  await page.locator('[data-testid="delete-password"]').fill(eve.password);
  await page.locator('[data-testid="delete-account"]').click();
  await expect(page).toHaveURL((url) => url.pathname === '/');
  await expect(page.locator('.navbar .nav-link[href="/login"]')).toBeVisible();
  await expect(page.locator('.article-preview h1', { hasText: title })).toHaveCount(0);

  await page.goto(`/article/${article.slug}`, { waitUntil: 'load' });
  await expect(page.getByText(title)).toHaveCount(0);
  await page.goto('/login', { waitUntil: 'load' });
  await page.fill('input[name="email"]', eve.email);
  await page.fill('input[name="password"]', eve.password);
  await page.click('button[type="submit"]');
  await expect(page.locator('.error-messages')).toBeVisible();
});
