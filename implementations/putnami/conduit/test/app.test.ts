import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';
import { issueToken, verifyToken } from '../src/server/jwt';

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
  const response = await testApp.fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(init.token ? { Authorization: `Token ${init.token}` } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const text = await response.text();
  return { status: response.status, json: text ? JSON.parse(text) : undefined };
}

describe('jwt', () => {
  it('verifies its own tokens and rejects a tampered one', () => {
    const token = issueToken(42, 'ada');
    expect(verifyToken(token)?.sub).toBe('42');
    const [h, p] = token.split('.');
    expect(verifyToken(`${h}.${p}.forged`)).toBeUndefined();
  });
});

describe('api', () => {
  it('registers, reads the current user and answers RealWorld errors', async () => {
    const created = await api('/users', {
      method: 'POST',
      body: { user: { username: 'ada', email: 'ada@example.com', password: 'password123' } },
    });
    expect(created.status).toBe(201);
    expect(created.json.user.bio).toBeNull();

    const me = await api('/user', { token: created.json.user.token });
    expect(me.json.user.username).toBe('ada');

    expect((await api('/user')).json).toEqual({ errors: { token: ['is missing'] } });
    const duplicate = await api('/users', {
      method: 'POST',
      body: { user: { username: 'ada', email: 'other@example.com', password: 'password123' } },
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.json).toEqual({ errors: { username: ['has already been taken'] } });
  });

  it('creates an article whose tags keep their order, and lists it', async () => {
    const login = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'ada@example.com', password: 'password123' } },
    });
    const token = login.json.user.token;
    const created = await api('/articles', {
      method: 'POST',
      token,
      body: { article: { title: 'Hello', description: 'd', body: 'b', tagList: ['zeta', 'alpha'] } },
    });
    expect(created.status).toBe(201);
    expect(created.json.article.tagList).toEqual(['zeta', 'alpha']);

    const list = await api('/articles?author=ada');
    expect(list.json.articlesCount).toBe(1);
    expect(list.json.articles[0].body).toBeUndefined();
  });

  it('keeps bookmarks private and idempotent', async () => {
    const login = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'ada@example.com', password: 'password123' } },
    });
    const token = login.json.user.token;
    const first = await api('/articles/welcome-to-conduit/bookmark', { method: 'POST', token });
    const again = await api('/articles/welcome-to-conduit/bookmark', { method: 'POST', token });
    expect(again.json.bookmark).toEqual(first.json.bookmark);
    expect((await api('/user/bookmarks', { token })).json.articlesCount).toBe(1);
    expect((await api('/articles/welcome-to-conduit', { token })).json.article.bookmarked).toBeUndefined();
    expect((await api('/user/bookmarks')).status).toBe(401);
  });

  it('serves the seeded demo user', async () => {
    const profile = await api('/profiles/johndoe');
    expect(profile.json.profile.username).toBe('johndoe');
  });
});

describe('pages', () => {
  it('renders the home page with the theme and the selector contract', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('href="/styles.css"');
    expect(html).toContain('class="navbar-brand"');
    expect(html).toContain('Global Feed');
  });

  it('sends a visitor of the editor to the login page', async () => {
    const response = await testApp.fetch('/editor', { redirect: 'manual' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/login');
  });

  it('signs in through the login form and sets an httpOnly session cookie', async () => {
    const response = await testApp.submitForm('/login', { email: 'ada@example.com', password: 'password123' });
    expect(response.status).toBe(303);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });
});
