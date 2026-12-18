import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

beforeAll(async () => {
  process.env['CONDUIT_SEED'] = 'false';
  db = await provision();
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const json = (method: string, body: unknown, token?: string): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

async function register(name: string): Promise<string> {
  const res = await testApp.fetch(
    '/api/users',
    json('POST', { user: { username: name, email: `${name}@example.com`, password: 'password123' } }),
  );
  expect(res.status).toBe(201);
  return ((await res.json()) as { user: { token: string } }).user.token;
}

describe('API', () => {
  it('registers, logs in and reads the current user', async () => {
    const token = await register('alice');
    const login = await testApp.fetch(
      '/api/users/login',
      json('POST', { user: { email: 'alice@example.com', password: 'password123' } }),
    );
    expect(login.status).toBe(200);
    const me = await testApp.fetch('/api/user', { headers: { authorization: `Token ${token}` } });
    expect(((await me.json()) as { user: { username: string; bio: null } }).user).toMatchObject({
      username: 'alice',
      bio: null,
    });
  });

  it('answers RealWorld errors', async () => {
    const missing = await testApp.fetch('/api/user');
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ errors: { token: ['is missing'] } });

    const blank = await testApp.fetch(
      '/api/users',
      json('POST', { user: { username: '', email: 'x@y.z', password: 'p' } }),
    );
    expect(blank.status).toBe(422);
    expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

    const wrong = await testApp.fetch(
      '/api/users/login',
      json('POST', { user: { email: 'nobody@example.com', password: 'password123' } }),
    );
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ errors: { credentials: ['invalid'] } });
  });

  it('creates, favorites, comments and lists articles', async () => {
    const author = await register('bob');
    const reader = await register('carol');
    const created = await testApp.fetch(
      '/api/articles',
      json('POST', { article: { title: 'Hello world', description: 'd', body: 'b', tagList: ['x', 'y'] } }, author),
    );
    expect(created.status).toBe(201);
    const { article } = (await created.json()) as { article: { slug: string; tagList: string[] } };
    expect(article.tagList).toEqual(['x', 'y']);

    const fav = await testApp.fetch(`/api/articles/${article.slug}/favorite`, json('POST', {}, reader));
    expect(((await fav.json()) as { article: { favoritesCount: number } }).article.favoritesCount).toBe(1);

    const comment = await testApp.fetch(
      `/api/articles/${article.slug}/comments`,
      json('POST', { comment: { body: 'Nice' } }, reader),
    );
    expect(comment.status).toBe(201);

    const forbidden = await testApp.fetch(`/api/articles/${article.slug}`, {
      method: 'DELETE',
      headers: { authorization: `Token ${reader}` },
    });
    expect(forbidden.status).toBe(403);

    const list = (await (await testApp.fetch('/api/articles?tag=x')).json()) as {
      articles: { body?: string }[];
      articlesCount: number;
    };
    expect(list.articlesCount).toBe(1);
    expect(list.articles[0]?.body).toBeUndefined();

    const tags = (await (await testApp.fetch('/api/tags')).json()) as { tags: string[] };
    expect(tags.tags).toContain('x');
  });
});

describe('pages', () => {
  it('serves the home page with the theme', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('<title>Conduit</title>');
    expect(html).toContain('href="/styles.css"');
    expect(html).toContain('Global Feed');
    expect((await testApp.fetch('/styles.css')).status).toBe(200);
  });

  it('signs up through the form and keeps the session in an httpOnly cookie', async () => {
    const res = await testApp.submitForm('/register', {
      username: 'dave',
      email: 'dave@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(303);
    expect(res.headers.get('set-cookie')).toContain('HttpOnly');
  });

  it('shows the errors of a refused sign-in', async () => {
    const res = await testApp.submitForm('/login', { email: 'nobody@example.com', password: 'wrong-password' });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('error-messages');
  });

  it('sends a signed-out visitor from the editor to the login page', async () => {
    const res = await testApp.fetch('/editor', { redirect: 'manual' });
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toContain('/login');
  });

  it('answers an unknown article with the not-found page', async () => {
    expect((await testApp.fetch('/article/no-such-article')).status).toBe(404);
  });
});
