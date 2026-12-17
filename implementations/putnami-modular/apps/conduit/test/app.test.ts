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

const json = (body: unknown, token?: string) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

describe('the API', () => {
  it('registers a user and publishes an article through the domain modules', async () => {
    const registered = await testApp.fetch(
      '/api/users',
      json({ user: { username: 'ada', email: 'ada@example.com', password: 'password123' } }),
    );
    expect(registered.status).toBe(201);
    const { user } = (await registered.json()) as { user: { token: string } };
    expect(Object.keys(user).sort((a, b) => a.localeCompare(b))).toEqual([
      'bio',
      'email',
      'image',
      'token',
      'username',
    ]);

    const created = await testApp.fetch(
      '/api/articles',
      json({ article: { title: 'Hello', description: 'First', body: '# Hi', tagList: ['intro'] } }, user.token),
    );
    expect(created.status).toBe(201);
    const listed = (await (await testApp.fetch('/api/articles?author=ada')).json()) as {
      articles: object[];
      articlesCount: number;
    };
    expect(listed.articlesCount).toBe(1);
    expect(listed.articles[0]).not.toHaveProperty('body');
  });

  it('answers the RealWorld error bodies', async () => {
    const missing = await testApp.fetch('/api/user');
    expect(missing.status).toBe(401);
    expect(await missing.json()).toEqual({ errors: { token: ['is missing'] } });
    const unknown = await testApp.fetch('/api/articles/no-such-article');
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ errors: { article: ['not found'] } });
  });
});

describe('the pages', () => {
  it('renders the home page with the demo articles and the shared theme', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('<link rel="stylesheet" href="/styles.css"/>');
    expect(html).toContain('Global Feed');
    expect(html).toContain('johndoe');
    expect((await testApp.fetch('/styles.css')).status).toBe(200);
  });

  it('signs a user up with the form and keeps the session in a cookie', async () => {
    const answer = await testApp.submitForm('/register', {
      username: 'grace',
      email: 'grace@example.com',
      password: 'password123',
    });
    expect(answer.status).toBe(303);
    const cookie = answer.headers.get('set-cookie') ?? '';
    expect(cookie).toContain('HttpOnly');
    const home = await (await testApp.fetch('/', { headers: { Cookie: cookie.split(';')[0] ?? '' } })).text();
    expect(home).toContain('href="/profile/grace"');
  });

  it('shows the form errors of the identity domain', async () => {
    const answer = await testApp.submitForm('/register', { username: '', email: 'nope', password: 'password123' });
    expect(answer.status).toBe(422);
    const html = await answer.text();
    expect(html).toContain('class="error-messages"');
    expect(html).toContain('username can&#x27;t be blank');
  });

  it('redirects a signed-out visitor away from the editor and the settings', async () => {
    const answers = await Promise.all(
      ['/editor', '/settings', '/?feed=following'].map((path) => testApp.fetch(path, { redirect: 'manual' })),
    );
    for (const answer of answers) {
      expect(answer.status).toBe(302);
      expect(answer.headers.get('location')).toBe('/login');
    }
  });
});
