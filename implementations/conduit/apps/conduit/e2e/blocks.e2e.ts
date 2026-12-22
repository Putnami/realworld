import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { API_BASE } from '../../../../../specs/e2e/helpers/config';
import { generateUniqueUser, login, logout } from '../../../../../specs/e2e/helpers/auth';

/** Posts to the API as a user, and answers the JSON body. */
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

const button = (page: Page) => page.locator('[data-testid="block-button"]');

test.describe('Blocks', () => {
  test.afterEach(async ({ context }) => {
    await context.close();
  });

  test('blocks and unblocks from a profile, whose articles leave the lists', async ({ page, request }) => {
    const alice = await newUser(request);
    const bob = await newUser(request);
    await newArticle(request, bob.token, 'Unwelcome');
    await login(page, alice.email, alice.password);

    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(button(page)).toHaveText('Block');
    await expect(page.locator('.article-preview')).toHaveCount(1);
    await button(page).click();
    await expect(button(page)).toHaveText('Unblock');
    await expect(page.locator('.article-preview')).toHaveCount(0);
    await page.reload({ waitUntil: 'load' });
    await expect(button(page)).toHaveText('Unblock');

    await page.goto(`/profile/${bob.username}/favorites`, { waitUntil: 'load' });
    await button(page).click();
    await expect(button(page)).toHaveText('Block');
    await expect(page).toHaveURL(new RegExp(`/profile/${bob.username}/favorites$`));
    await page.goto(`/profile/${bob.username}`, { waitUntil: 'load' });
    await expect(page.locator('.article-preview')).toHaveCount(1);
  });

  test('shows no button on one’s own profile, nor signed out', async ({ page, request }) => {
    const alice = await newUser(request);
    await login(page, alice.email, alice.password);
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await expect(page.locator('.profile-page h4')).toHaveText(alice.username);
    await expect(button(page)).toHaveCount(0);
    await logout(page);
    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await expect(page.locator('.profile-page h4')).toHaveText(alice.username);
    await expect(button(page)).toHaveCount(0);
  });

  test('tells a blocked user what is refused, on the page they are on', async ({ page, request }) => {
    const alice = await newUser(request);
    const bob = await newUser(request);
    const slug = await newArticle(request, alice.token, 'Members only');
    await api(request, `/profiles/${bob.username}/block`, alice.token);
    await login(page, bob.email, bob.password);
    const errors = page.locator('.error-messages');

    await page.goto(`/profile/${alice.username}`, { waitUntil: 'load' });
    await page.getByRole('button', { name: `Follow ${alice.username}` }).click();
    await expect(errors).toHaveText('profile forbidden');
    await expect(page).toHaveURL(new RegExp(`/profile/${alice.username}$`));

    // A favorite clicked in a list shows its refusal on the page of the article.
    await page.reload({ waitUntil: 'load' });
    await page.locator('.article-preview button').click();
    await expect(errors).toHaveText('article forbidden');

    await page.goto(`/article/${slug}`, { waitUntil: 'load' });
    await expect(page.locator('.article-page h1')).toHaveText('Members only');
    await page.fill('textarea[name="body"]', 'Let me in');
    await page.getByRole('button', { name: 'Post Comment' }).click();
    await expect(errors).toHaveText('article forbidden');
    await expect(page).toHaveURL(new RegExp(`/article/${slug}$`));
    await expect(page.locator('.card-text')).toHaveCount(0);
  });
});
