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

  it('answers a refused query in the RealWorld error format', async () => {
    const { json } = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'johndoe@example.com', password: 'password123' } },
    });
    expect(await api('/user/notifications?limit=abc&offset=1.5', { token: json.user.token })).toEqual({
      status: 400,
      json: { errors: { limit: ['must be of type number'], offset: ['must be an integer'] } },
    });
  });
});

describe('the article search', () => {
  it('answers the list items of GET /api/articles, signed in or not', async () => {
    const { status, json } = await api('/search/articles?q=WELCOME%20johndoe');
    expect(status).toBe(200);
    expect(json.articlesCount).toBe(1);
    expect(json).toEqual((await api('/articles?tag=welcome')).json);
    expect((await api('/search/articles?q=%25')).json).toEqual({ articles: [], articlesCount: 0 });
  });

  it('refuses an unknown order', async () => {
    for (const sort of ['oldest', '']) {
      expect(await api(`/search/articles?sort=${sort}`)).toEqual({
        status: 422,
        json: { errors: { sort: ['is invalid'] } },
      });
    }
  });
});

describe('the blocks', () => {
  it('blocks, lists and unblocks a user', async () => {
    const { json } = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'johndoe@example.com', password: 'password123' } },
    });
    const token = json.user.token as string;
    for (const [method, path] of [
      ['POST', '/profiles/janedoe/block'],
      ['DELETE', '/profiles/janedoe/block'],
      ['GET', '/user/blocks'],
    ] as const) {
      expect((await api(path, { method })).status).toBe(401);
    }
    const blocked = await api('/profiles/janedoe/block', { method: 'POST', token });
    expect(blocked).toEqual({
      status: 200,
      json: { block: { username: 'janedoe', createdAt: expect.any(String) } },
    });
    expect(await api('/user/blocks', { token })).toEqual({
      status: 200,
      json: { blocks: [blocked.json.block], blocksCount: 1 },
    });
    expect(await api('/articles?author=janedoe', { token })).toEqual({
      status: 200,
      json: { articles: [], articlesCount: 0 },
    });
    for (let i = 0; i < 2; i++) {
      expect((await api('/profiles/janedoe/block', { method: 'DELETE', token })).status).toBe(204);
    }
    expect((await api('/user/blocks', { token })).json).toEqual({ blocks: [], blocksCount: 0 });
  });
});

describe('the pages', () => {
  it('shows the search text and order again, and an unknown order as the default one', async () => {
    const popular = await (await testApp.fetch('/search?q=welcome&sort=popular')).text();
    expect(popular).toContain('value="welcome"');
    expect(popular).toContain('Welcome to Conduit');
    expect(popular).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-popular"/);
    const unknown = await testApp.fetch('/search?q=no-such-text&sort=oldest');
    expect(unknown.status).toBe(200);
    const html = await unknown.text();
    expect(html).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-recent"/);
    expect(html).toContain('No articles found.');
  });

  it('renders the home page with the seeded articles and tags', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('class="tag-pill tag-default"');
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

  it.each(['/editor', '/notifications'])('sends a signed-out visitor of %s to the login page', async (path) => {
    const response = await testApp.fetch(path, { redirect: 'manual' });
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.headers.get('location')).toBe('/login');
  });
});
