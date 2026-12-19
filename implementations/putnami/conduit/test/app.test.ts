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

async function post(path: string, body: unknown, token?: string) {
  return testApp.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}

describe('API', () => {
  it('registers, publishes an article and lists it', async () => {
    const registered = await post('/api/users', {
      user: { username: 'ada', email: 'ada@example.com', password: 'password123' },
    });
    expect(registered.status).toBe(201);
    const { user } = (await registered.json()) as { user: { token: string; bio: string | null } };
    expect(user.bio).toBeNull();

    const created = await post(
      '/api/articles',
      { article: { title: 'Hello world', description: 'd', body: 'b', tagList: ['b-tag', 'a-tag'] } },
      user.token,
    );
    expect(created.status).toBe(201);
    const { article } = (await created.json()) as { article: { slug: string; tagList: string[] } };
    expect(article.tagList).toEqual(['b-tag', 'a-tag']);

    const listed = (await (await testApp.fetch('/api/articles?author=ada')).json()) as { articlesCount: number };
    expect(listed.articlesCount).toBe(1);
  });

  it('answers errors in the RealWorld format', async () => {
    const blank = await post('/api/users', { user: { username: '', email: 'x@example.com', password: 'p' } });
    expect(blank.status).toBe(422);
    expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

    const anonymous = await testApp.fetch('/api/user');
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ errors: { token: ['is missing'] } });

    const missing = await testApp.fetch('/api/articles/no-such-article');
    expect(missing.status).toBe(404);
    expect(await missing.json()).toEqual({ errors: { article: ['not found'] } });
  });
});

describe('pages', () => {
  it('shows the seeded articles of johndoe on the home page', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('href="/profile/johndoe"');
  });

  it('signs in with the login form and keeps the session in an httpOnly cookie', async () => {
    const response = await testApp.submitForm('/login', { email: 'john@example.com', password: 'password123' });
    expect(response.status).toBe(303);
    const cookie = response.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('HttpOnly');

    const session = cookie.split(';')[0] ?? '';
    const home = await (await testApp.fetch('/', { headers: { Cookie: session } })).text();
    expect(home).toContain('href="/editor"');
  });

  it('answers a wrong password with the form and its error list', async () => {
    const response = await testApp.submitForm('/login', { email: 'john@example.com', password: 'nope' });
    expect(response.status).toBe(422);
    expect(await response.text()).toContain('error-messages');
  });
});

describe('Bookmarks', () => {
  it('keeps a private, idempotent reading list, newest bookmark first', async () => {
    const reader = (await (
      await post('/api/users', { user: { username: 'reader', email: 'reader@example.com', password: 'password123' } })
    ).json()) as { user: { token: string } };
    const token = reader.user.token;
    const slugs: string[] = [];
    for (const title of ['First read', 'Second read']) {
      const created = await post('/api/articles', { article: { title, description: 'd', body: 'b' } }, token);
      slugs.push(((await created.json()) as { article: { slug: string } }).article.slug);
    }
    const first = (await (await post(`/api/articles/${slugs[0]}/bookmark`, {}, token)).json()) as {
      bookmark: { createdAt: string };
    };
    const again = (await (await post(`/api/articles/${slugs[0]}/bookmark`, {}, token)).json()) as {
      bookmark: { createdAt: string };
    };
    expect(again.bookmark.createdAt).toBe(first.bookmark.createdAt);
    await post(`/api/articles/${slugs[1]}/bookmark`, {}, token);

    const auth = { headers: { Authorization: `Token ${token}` } };
    const listed = (await (await testApp.fetch('/api/user/bookmarks', auth)).json()) as {
      articles: { slug: string }[];
      articlesCount: number;
    };
    expect(listed.articlesCount).toBe(2);
    expect(listed.articles.map((a) => a.slug)).toEqual([slugs[1], slugs[0]]);

    const removed = await testApp.fetch(`/api/articles/${slugs[1]}/bookmark`, { method: 'DELETE', ...auth });
    expect(removed.status).toBe(204);
    const after = (await (await testApp.fetch('/api/user/bookmarks', auth)).json()) as { articlesCount: number };
    expect(after.articlesCount).toBe(1);
    expect((await testApp.fetch('/api/user/bookmarks')).status).toBe(401);
  });
});
