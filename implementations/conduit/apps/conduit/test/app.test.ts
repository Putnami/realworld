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

  it('answers a rejected query parameter in the RealWorld error format', async () => {
    expect(await api('/articles?limit=abc')).toEqual({
      status: 400,
      json: { errors: { limit: ['must be of type number'] } },
    });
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
      body: { article: { title: 'From the app test 7', description: 'd', body: 'b', tagList: ['apptest'] } },
    });
    expect(created.status).toBe(201);
    const listed = await api(`/articles?author=${name}`);
    expect(listed.json.articlesCount).toBe(1);
    expect(listed.json.articles[0].body).toBeUndefined();
    expect(await api(`/search/articles?q=${name}`)).toEqual(listed);
    expect((await api('/search/articles?q=&limit=1')).json.articles).toHaveLength(1);
    // A text of digits stays a text: `0000000007` is not 7.
    expect((await api('/search/articles?q=0000000007')).json.articlesCount).toBe(0);
  });

  it('refuses an unknown search sort', async () => {
    for (const sort of ['oldest', '']) {
      expect(await api(`/search/articles?sort=${sort}`)).toEqual({
        status: 422,
        json: { errors: { sort: ['is invalid'] } },
      });
    }
  });
});

describe('the pages', () => {
  it('renders the home page with the seeded articles and tags', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('class="tag-pill tag-default"');
  });

  it('renders the search page with the text, the order and the results', async () => {
    const html = await (await testApp.fetch('/search?q=CONDUIT+johndoe&sort=popular')).text();
    expect(html).toContain('value="CONDUIT johndoe"');
    expect(html).toContain('href="/search?q=CONDUIT+johndoe&amp;sort=recent"');
    expect(html).toContain('Welcome to Conduit');
    expect(html).not.toContain('Notes from Jane');
    expect(await (await testApp.fetch('/search?q=no-such-words')).text()).toContain('No articles found.');
    expect(await (await testApp.fetch('/search')).text()).toContain('Notes from Jane');
    expect((await testApp.fetch('/search?sort=oldest')).status).toBe(200);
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

  it('sends a signed-out visitor of the notifications to the login page', async () => {
    const response = await testApp.fetch('/notifications', { redirect: 'manual' });
    expect(response.headers.get('location')).toBe('/login');
    const posted = await testApp.submitForm('/notifications', { intent: 'readAll' });
    expect(posted.headers.get('location')).toBe('/login');
  });
});
