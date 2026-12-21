import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { slugify } from '../src/articles/articles.service';
import { renderMarkdown } from '../src/articles/markdown';
import { app } from '../src/main';
import { avatar } from '../src/ui/avatar';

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

const json = (method: string, body: unknown, token?: string): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

async function register(name: string): Promise<string> {
  const response = await testApp.fetch(
    '/api/users',
    json('POST', { user: { username: name, email: `${name}@example.com`, password: 'password123' } }),
  );
  expect(response.status).toBe(201);
  return ((await response.json()) as { user: { token: string } }).user.token;
}

describe('API', () => {
  it('registers, signs in and reads the current user', async () => {
    const token = await register('ada');
    const me = await testApp.fetch('/api/user', { headers: { Authorization: `Token ${token}` } });
    expect(((await me.json()) as { user: { username: string } }).user.username).toBe('ada');

    const login = await testApp.fetch(
      '/api/users/login',
      json('POST', { user: { email: 'ada@example.com', password: 'password123' } }),
    );
    expect(login.status).toBe(200);
  });

  it('answers RealWorld errors', async () => {
    const blank = await testApp.fetch(
      '/api/users',
      json('POST', { user: { username: '', email: 'x@example.com', password: 'password123' } }),
    );
    expect(blank.status).toBe(422);
    expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

    const anonymous = await testApp.fetch('/api/user');
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ errors: { token: ['is missing'] } });

    const missing = await testApp.fetch('/api/articles/no-such-article');
    expect(missing.status).toBe(404);
  });

  it('publishes an article, favorites it and lists it by tag', async () => {
    const token = await register('grace');
    const created = await testApp.fetch(
      '/api/articles',
      json('POST', { article: { title: 'Compilers', description: 'd', body: 'b', tagList: ['cs', 'history'] } }, token),
    );
    expect(created.status).toBe(201);
    const { article } = (await created.json()) as { article: { slug: string; tagList: string[] } };
    expect(article.tagList).toEqual(['cs', 'history']);

    const favorite = await testApp.fetch(`/api/articles/${article.slug}/favorite`, {
      method: 'POST',
      headers: { Authorization: `Token ${token}` },
    });
    expect(((await favorite.json()) as { article: { favoritesCount: number } }).article.favoritesCount).toBe(1);

    const list = (await (await testApp.fetch('/api/articles?tag=cs')).json()) as { articlesCount: number };
    expect(list.articlesCount).toBe(1);
  });
});

describe('pages', () => {
  it('renders the home page with the seeded articles', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('navbar-brand');
    expect(html).toContain('Welcome to Conduit');
  });

  it('signs in with the form and shows the user in the header', async () => {
    await register('linus');
    const signedIn = await testApp.submitForm('/login', { email: 'linus@example.com', password: 'password123' });
    expect(signedIn.status).toBe(303);
    expect(signedIn.headers.get('set-cookie')).toContain('session=');
  });

  it('shows the error of a wrong password', async () => {
    const refused = await testApp.submitForm('/login', { email: 'nobody@example.com', password: 'wrong-password' });
    expect(refused.status).toBe(401);
    expect(await refused.text()).toContain('error-messages');
  });

  it('answers an unknown article with the not-found page', async () => {
    const missing = await testApp.fetch('/article/no-such-article');
    expect(missing.status).toBe(404);
  });
});

describe('helpers', () => {
  it('slugs a title with a unique suffix', () => {
    expect(slugify('Hello, World!')).toMatch(/^hello-world-[0-9a-f]{8}$/);
  });

  it('renders markdown without raw HTML or unsafe links', () => {
    const html = renderMarkdown('**bold** <script>alert(1)</script> [x](javascript:alert(1))');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
  });

  it('falls back to the default avatar for unsafe images', () => {
    expect(avatar(null)).toBe('/default-avatar.svg');
    expect(avatar('javascript:alert(1)')).toBe('/default-avatar.svg');
    expect(avatar('https://example.com/a.png')).toBe('https://example.com/a.png');
  });
});
