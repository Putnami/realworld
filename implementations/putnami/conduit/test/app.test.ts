import { afterAll, beforeAll, expect, it } from 'bun:test';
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

const json = (method: string, body: unknown, token?: string): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

it('registers a user, then creates and lists an article through the API', async () => {
  const registered = await testApp.fetch(
    '/api/users',
    json('POST', { user: { username: 'ada', email: 'ada@example.com', password: 'password123' } }),
  );
  expect(registered.status).toBe(201);
  const { user } = (await registered.json()) as { user: { token: string; username: string } };
  expect(user.username).toBe('ada');

  const created = await testApp.fetch(
    '/api/articles',
    json(
      'POST',
      { article: { title: 'Hello World', description: 'First', body: 'Body', tagList: ['intro'] } },
      user.token,
    ),
  );
  expect(created.status).toBe(201);
  const { article } = (await created.json()) as { article: { slug: string; tagList: string[] } };
  expect(article.slug).toBe('hello-world');
  expect(article.tagList).toEqual(['intro']);

  const listed = (await (await testApp.fetch('/api/articles?author=ada')).json()) as {
    articlesCount: number;
    articles: object[];
  };
  expect(listed.articlesCount).toBe(1);
  expect(listed.articles[0]).not.toHaveProperty('body');
});

it('answers the RealWorld error bodies', async () => {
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
  expect(await missing.json()).toEqual({ errors: { article: ['not found'] } });
});

it('renders the home page with the seeded articles and the theme', async () => {
  const html = await (await testApp.fetch('/')).text();
  expect(html).toContain('<title>Conduit</title>');
  expect(html).toContain('Welcome to Conduit');
  expect(html).toContain('href="/styles.css"');
  expect((await testApp.fetch('/styles.css')).status).toBe(200);
});

it('signs up through the register form and keeps the session in an httpOnly cookie', async () => {
  const response = await testApp.submitForm('/register', {
    username: 'grace',
    email: 'grace@example.com',
    password: 'password123',
  });
  expect(response.status).toBe(303);
  expect(response.headers.get('set-cookie') ?? '').toContain('HttpOnly');
});
