import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

// The whole application: every domain module, its migrations and the demo seed.
beforeAll(async () => {
  db = await provision({ sources: [] });
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const json = (body: unknown, token?: string): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

async function register(name = `u${Math.random().toString(36).slice(2, 10)}`) {
  const res = await testApp.fetch(
    '/api/users',
    json({ user: { username: name, email: `${name}@example.com`, password: 'password123' } }),
  );
  expect(res.status).toBe(201);
  return { name, token: ((await res.json()) as { user: { token: string } }).user.token };
}

describe('API', () => {
  it('registers, answers the RealWorld error body and the 401 of a missing token', async () => {
    const { name } = await register();
    const dup = await testApp.fetch(
      '/api/users',
      json({ user: { username: name, email: 'other@example.com', password: 'password123' } }),
    );
    expect(dup.status).toBe(409);
    expect(await dup.json()).toEqual({ errors: { username: ['has already been taken'] } });
    const anonymous = await testApp.fetch('/api/user');
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ errors: { token: ['is missing'] } });
  });

  it('creates an article through one domain and comments on it through another', async () => {
    const { token } = await register();
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'Modular', description: 'd', body: 'b', tagList: ['x'] } }, token),
    );
    expect(created.status).toBe(201);
    const { article } = (await created.json()) as { article: { slug: string } };
    const comment = await testApp.fetch(
      `/api/articles/${article.slug}/comments`,
      json({ comment: { body: 'nice' } }, token),
    );
    expect(comment.status).toBe(201);
    const del = await testApp.fetch(`/api/articles/${article.slug}`, {
      method: 'DELETE',
      headers: { Authorization: `Token ${token}` },
    });
    expect(del.status).toBe(204);
    expect((await testApp.fetch(`/api/articles/${article.slug}/comments`)).status).toBe(404);
  });

  it('keeps bookmarks private and out of the article object', async () => {
    const { token } = await register();
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'Later', description: 'd', body: 'b' } }, token),
    );
    const { article } = (await created.json()) as { article: { slug: string } };
    const marked = await testApp.fetch(`/api/articles/${article.slug}/bookmark`, json({}, token));
    expect(marked.status).toBe(200);
    const list = await testApp.fetch('/api/user/bookmarks', { headers: { Authorization: `Token ${token}` } });
    expect(((await list.json()) as { articlesCount: number }).articlesCount).toBe(1);
    const other = await register();
    const theirs = await testApp.fetch('/api/user/bookmarks', { headers: { Authorization: `Token ${other.token}` } });
    expect(((await theirs.json()) as { articlesCount: number }).articlesCount).toBe(0);
    const single = (await (await testApp.fetch(`/api/articles/${article.slug}`)).json()) as { article: object };
    expect('bookmarked' in single.article).toBe(false);
  });

  it('serves the seeded demo user', async () => {
    const res = await testApp.fetch('/api/profiles/johndoe');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { profile: { username: string } }).profile.username).toBe('johndoe');
  });
});

describe('pages', () => {
  it('renders the home page with the theme and the seeded articles', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('<link rel="stylesheet" href="/styles.css"/>');
    expect(html).toContain('class="article-preview"');
    expect(html).toContain('Global Feed');
  });

  it('signs up through the form and sets the session cookie', async () => {
    const name = `p${Math.random().toString(36).slice(2, 10)}`;
    const res = await testApp.submitForm('/register', {
      username: name,
      email: `${name}@example.com`,
      password: 'password123',
    });
    expect(res.status).toBe(303);
    expect(res.headers.get('set-cookie')).toContain('jwt=');
    const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const home = await (await testApp.fetch('/', { headers: { Cookie: cookie } })).text();
    expect(home).toContain(`href="/profile/${name}"`);
  });

  it('shows the form errors of a bad sign-in', async () => {
    const res = await testApp.submitForm('/login', { email: 'nobody@example.com', password: 'wrong-password' });
    expect(res.status).toBe(422);
    expect(await res.text()).toContain('credentials invalid');
  });

  it('redirects the editor and the following feed to the login page when signed out', async () => {
    expect((await testApp.fetch('/editor', { redirect: 'manual' })).headers.get('location')).toBe('/login');
    expect((await testApp.fetch('/?feed=following', { redirect: 'manual' })).headers.get('location')).toBe('/login');
  });

  it('renders the markdown body with raw HTML escaped', async () => {
    const { token } = await register();
    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'MD', description: 'd', body: '# Title\n\n<script>alert(1)</script>' } }, token),
    );
    const { article } = (await created.json()) as { article: { slug: string } };
    const html = await (await testApp.fetch(`/article/${article.slug}`)).text();
    expect(html).toContain('<h1>Title</h1>');
    expect(html).not.toContain('<script>alert(1)</script>');
  });

  it('answers an unknown article with the not-found page', async () => {
    const res = await testApp.fetch('/article/no-such-article');
    expect(res.status).toBe(404);
  });
});
