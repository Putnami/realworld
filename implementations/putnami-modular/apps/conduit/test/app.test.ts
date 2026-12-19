import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

// The whole application on an isolated database migrated with every domain's migrations.
beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const json = (body: unknown, token?: string) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

describe('API', () => {
  it('registers, then answers the user and an article with the RealWorld shapes', async () => {
    const res = await testApp.fetch(
      '/api/users',
      json({ user: { username: 'apiuser', email: 'api@example.com', password: 'password123' } }),
    );
    expect(res.status).toBe(201);
    const { user } = (await res.json()) as { user: { token: string } };
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'From the API', description: 'd', body: '**b**', tagList: ['api'] } }, user.token),
    );
    expect(created.status).toBe(201);
    const { article } = (await created.json()) as { article: Record<string, unknown> };
    expect(Object.keys(article)).toHaveLength(10);
    const listed = (await (await testApp.fetch('/api/articles?tag=api')).json()) as {
      articles: object[];
      articlesCount: number;
    };
    expect(listed.articlesCount).toBe(1);
    expect(Object.keys(listed.articles[0] as object)).toHaveLength(9);
  });

  it('answers the RealWorld error body without a token and for an unknown article', async () => {
    const missing = await testApp.fetch('/api/user');
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ errors: { token: ['is missing'] } });
    const unknown = await testApp.fetch('/api/articles/no-such-article');
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ errors: { article: ['not found'] } });
  });

  it('deletes the comments of a deleted article, across the two domains', async () => {
    const res = await testApp.fetch(
      '/api/users',
      json({ user: { username: 'cleaner', email: 'cleaner@example.com', password: 'password123' } }),
    );
    const { user } = (await res.json()) as { user: { token: string } };
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'Short lived', description: 'd', body: 'b' } }, user.token),
    );
    const { article } = (await created.json()) as { article: { slug: string } };
    await testApp.fetch(`/api/articles/${article.slug}/comments`, json({ comment: { body: 'Bye' } }, user.token));
    const deleted = await testApp.fetch(`/api/articles/${article.slug}`, {
      method: 'DELETE',
      headers: { Authorization: `Token ${user.token}` },
    });
    expect(deleted.status).toBe(204);
    expect((await testApp.fetch(`/api/articles/${article.slug}/comments`)).status).toBe(404);
  });
});

describe('Pages', () => {
  it('serves the theme and the seeded demo articles on the home page', async () => {
    expect((await testApp.fetch('/styles.css')).status).toBe(200);
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('href="/profile/johndoe"');
  });

  it('signs up through the form, keeps the session in an httpOnly cookie, and shows the user in the navbar', async () => {
    const res = await testApp.submitForm('/register', {
      username: 'formuser',
      email: 'form@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(303);
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('HttpOnly');
    const session = cookie.split(';')[0] as string;
    const home = await (await testApp.fetch('/', { headers: { Cookie: session } })).text();
    expect(home).toContain('href="/profile/formuser"');
    expect(home).toContain('Your Feed');
  });

  it('answers a refused registration with the form and its errors', async () => {
    const res = await testApp.submitForm('/register', {
      username: 'x',
      email: 'not-an-email',
      password: 'password123',
    });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('email is invalid');
  });

  it('sends a signed-out visitor of the editor or of their feed to the login page', async () => {
    for (const path of ['/editor', '/?feed=following', '/settings']) {
      // biome-ignore lint/performance/noAwaitInLoops: one request at a time keeps the failure readable.
      const res = await testApp.fetch(path, { redirect: 'manual' });
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('/login');
    }
  });

  it('escapes raw HTML in an article body', async () => {
    const res = await testApp.fetch(
      '/api/users',
      json({ user: { username: 'xss', email: 'xss@example.com', password: 'password123' } }),
    );
    const { user } = (await res.json()) as { user: { token: string } };
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'Unsafe', description: 'd', body: 'Hi <script>alert(1)</script>' } }, user.token),
    );
    const { article } = (await created.json()) as { article: { slug: string } };
    const html = await (await testApp.fetch(`/article/${article.slug}`)).text();
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>alert(1)</script>');
  });
});
