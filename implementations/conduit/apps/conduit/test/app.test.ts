import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function api(path: string, init: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init.token) headers['Authorization'] = `Token ${init.token}`;
  const response = await testApp.fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: response.status, json: response.status === 204 ? null : await response.json() };
}

describe('the API', () => {
  it('answers the RealWorld error format for a missing token', async () => {
    expect(await api('/user')).toEqual({ status: 401, json: { errors: { token: ['is missing'] } } });
  });

  it('registers, publishes and lists an article', async () => {
    const name = `app_${crypto.randomUUID().slice(0, 8)}`;
    const registered = await api('/users', {
      method: 'POST',
      body: { user: { username: name, email: `${name}@example.com`, password: 'password123' } },
    });
    expect(registered.status).toBe(201);
    const token = registered.json.user.token as string;
    const created = await api('/articles', {
      method: 'POST',
      token,
      body: { article: { title: 'From the app test', description: 'd', body: 'b', tagList: ['apptest'] } },
    });
    expect(created.status).toBe(201);
    const listed = await api(`/articles?author=${name}`);
    expect(listed.json.articlesCount).toBe(1);
    expect(listed.json.articles[0].body).toBeUndefined();
  });

  it('searches the articles, signed in or not, in the shape of the article list', async () => {
    const listed = await api('/articles?limit=100');
    expect(await api('/search/articles?limit=100')).toEqual(listed);
    expect(await api('/search/articles?q=%20&sort=recent&limit=100')).toEqual(listed);
    const found = await api('/search/articles?q=JANEDOE+notes&sort=popular&limit=1&offset=0');
    expect(found.json.articles.map((a: { title: string }) => a.title)).toEqual(['Notes from Jane']);
    expect(found.json.articlesCount).toBe(1);
  });

  it('refuses an unknown order', async () => {
    const refused = { status: 422, json: { errors: { sort: ['is invalid'] } } };
    expect(await api('/search/articles?sort=oldest')).toEqual(refused);
    expect(await api('/search/articles?sort=')).toEqual(refused);
  });
});

describe('the pages', () => {
  it('renders the home page with the seeded articles and tags', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('class="tag-pill tag-default"');
  });

  it('renders a search with its text, its order and its links', async () => {
    const html = await (await testApp.fetch('/search?q=conduit+%22johndoe&sort=popular')).text();
    expect(html).toContain('value="conduit &quot;johndoe"');
    expect(html).toContain('No articles found.');
    expect(html).toContain('href="/search?q=conduit+%22johndoe&amp;sort=recent"');
    expect(html).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-popular"/);
    const all = await (await testApp.fetch('/search')).text();
    expect(all).toContain('Welcome to Conduit');
    expect(all).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-recent"/);
  });

  it('signs in through the form and keeps the token in an httpOnly cookie', async () => {
    const response = await testApp.submitForm('/login', { email: 'johndoe@example.com', password: 'password123' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });

  it('answers a wrong password with the form and its error', async () => {
    const response = await testApp.submitForm('/login', { email: 'johndoe@example.com', password: 'wrong-one' });
    expect(response.status).toBe(422);
    expect(await response.text()).toContain('credentials invalid');
  });

  it('sends a signed-out visitor of the editor to the login page', async () => {
    const response = await testApp.fetch('/editor', { redirect: 'manual' });
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.headers.get('location')).toBe('/login');
  });
});
