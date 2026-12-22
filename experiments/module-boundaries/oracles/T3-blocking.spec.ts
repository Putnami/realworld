import { expect, test } from '@playwright/test';
import { registerUserViaAPI } from '../../../specs/e2e/helpers/api';
import { login } from '../../../specs/e2e/helpers/auth';
import { call, person } from './support';

test('blocks and unblocks from the profile, and the lists follow', async ({ page, request }) => {
  const alice = person('alice');
  const bob = person('bob');
  await registerUserViaAPI(request, alice);
  const bobToken = await registerUserViaAPI(request, bob);
  const title = `By ${bob.username}`;
  await call(request, 'POST', '/articles', bobToken, { article: { title, description: 'd', body: 'b', tagList: [] } });

  await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
  await expect(page.locator('.user-info h4')).toHaveText(bob.username);
  await expect(page.locator('[data-testid="block-button"]')).toHaveCount(0);

  await login(page, alice.email, alice.password);
  await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
  await expect(page.locator('.user-info h4')).toHaveText(alice.username);
  await expect(page.locator('[data-testid="block-button"]')).toHaveCount(0);

  await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
  const button = page.locator('[data-testid="block-button"]');
  await expect(button).toHaveText(/^\s*Block\s*$/);
  await expect(page.locator('.article-preview h1')).toHaveText([title]);
  await button.click();
  await expect(button).toHaveText(/^\s*Unblock\s*$/);
  await page.reload({ waitUntil: 'load' });
  await expect(button).toHaveText(/^\s*Unblock\s*$/);
  await expect(page.locator('.article-preview h1')).toHaveCount(0);

  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('.feed-toggle')).toBeVisible();
  await expect(page.locator('.article-preview h1', { hasText: title })).toHaveCount(0);

  await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
  await button.click();
  await expect(button).toHaveText(/^\s*Block\s*$/);
  await expect(page.locator('.article-preview h1')).toHaveText([title]);
});

test('a blocked user is told that following and commenting are refused', async ({ page, request }) => {
  const alice = person('alice');
  const bob = person('bob');
  const aliceToken = await registerUserViaAPI(request, alice);
  await registerUserViaAPI(request, bob);
  const { article } = await call(request, 'POST', '/articles', aliceToken, {
    article: { title: `By ${alice.username}`, description: 'd', body: 'b', tagList: [] },
  });
  await call(request, 'POST', `/profiles/${bob.username}/block`, aliceToken);

  await login(page, bob.email, bob.password);
  await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
  await page.getByRole('button', { name: /Follow/ }).click();
  await expect(page.locator('.error-messages')).toContainText('profile forbidden');
  await expect(page).toHaveURL(new RegExp(`/profile/${alice.username}$`));
  await expect(page.getByRole('button', { name: /Unfollow/ })).toHaveCount(0);

  await page.goto(`/article/${article.slug}`, { waitUntil: 'load' });
  await page.locator('textarea[name="body"]').fill('Let me in');
  await page.getByRole('button', { name: 'Post Comment' }).click();
  await expect(page.locator('.error-messages')).toContainText('article forbidden');
  await expect(page).toHaveURL(new RegExp(`/article/${article.slug}$`));
});
