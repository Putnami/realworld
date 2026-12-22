import { expect, test } from '@playwright/test';
import { loginUserViaAPI, registerUserViaAPI } from '../../../specs/e2e/helpers/api';
import { login } from '../../../specs/e2e/helpers/auth';
import { call, person } from './support';

test('the navbar counts, the page lists, and both follow what is read', async ({ page, request }) => {
  const author = person('author');
  const fan = person('fan');
  const authorToken = await registerUserViaAPI(request, author);
  const fanToken = await registerUserViaAPI(request, fan);
  await login(page, author.email, author.password);

  const link = page.locator('.navbar .nav-link[data-testid="notifications-link"]');
  await expect(link).toHaveText(/^\s*Notifications\s*$/);
  await expect(page.locator('[data-testid="unread-count"]')).toHaveCount(0);
  await link.click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.locator('[data-testid="notifications-empty"]')).toHaveText('No notifications yet.');
  await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);

  const title = `Heard of ${author.username}`;
  const { article } = await call(request, 'POST', '/articles', authorToken, {
    article: { title, description: 'd', body: 'b', tagList: [] },
  });
  await call(request, 'POST', `/profiles/${author.username}/follow`, fanToken);
  await call(request, 'POST', `/articles/${article.slug}/favorite`, fanToken);
  await call(request, 'POST', `/articles/${article.slug}/comments`, fanToken, { comment: { body: 'Nice' } });

  await page.goto('/notifications', { waitUntil: 'load' });
  const items = page.locator('[data-testid="notification"]');
  await expect(items).toHaveCount(3);
  await expect(page.locator('[data-testid="unread-count"]')).toHaveText('3');
  await expect(items.nth(0)).toContainText(`${fan.username} commented on ${title}`);
  await expect(items.nth(1)).toContainText(`${fan.username} favorited ${title}`);
  await expect(items.nth(2)).toContainText(`${fan.username} followed you`);
  await expect(items.nth(0).getByRole('link', { name: title })).toHaveAttribute('href', `/article/${article.slug}`);
  await expect(items.nth(2).getByRole('link', { name: fan.username })).toHaveAttribute(
    'href',
    `/profile/${fan.username}`,
  );
  await expect(items.nth(1)).toHaveAttribute('data-read', 'false');

  await items.nth(1).locator('[data-testid="mark-read"]').click();
  await expect(items.nth(1)).toHaveAttribute('data-read', 'true');
  await expect(items.nth(1).locator('[data-testid="mark-read"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="unread-count"]')).toHaveText('2');

  await page.reload({ waitUntil: 'load' });
  await expect(items.nth(1)).toHaveAttribute('data-read', 'true');
  await page.locator('[data-testid="mark-all-read"]').click();
  await expect(page.locator('[data-testid="unread-count"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="mark-all-read"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="notification"][data-read="true"]')).toHaveCount(3);
  expect(await loginUserViaAPI(request, author.email, author.password)).toBeTruthy();
});

test('pages hold twenty, and a signed-out visitor is sent to login', async ({ page, request }) => {
  await page.goto('/notifications', { waitUntil: 'load' });
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator('[data-testid="notifications-link"]')).toHaveCount(0);

  const author = person('author');
  const fan = person('fan');
  const authorToken = await registerUserViaAPI(request, author);
  const fanToken = await registerUserViaAPI(request, fan);
  const { article } = await call(request, 'POST', '/articles', authorToken, {
    article: { title: `Busy ${author.username}`, description: 'd', body: 'b', tagList: [] },
  });
  for (let i = 0; i < 21; i++) {
    await call(request, 'POST', `/articles/${article.slug}/comments`, fanToken, { comment: { body: `n${i}` } });
  }
  await login(page, author.email, author.password);
  await page.goto('/notifications', { waitUntil: 'load' });
  await expect(page.locator('[data-testid="notification"]')).toHaveCount(20);
  await expect(page.locator('[data-testid="unread-count"]')).toHaveText('21');
});
