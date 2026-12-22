import { afterAll, beforeAll, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

const post = (path: string, body: unknown, token?: string) =>
  testApp.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: JSON.stringify(body),
  });

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

it('seeds johndoe and serves the home page with the theme', async () => {
  const html = await (await testApp.fetch('/')).text();
  expect(html).toContain('<title>Conduit</title>');
  expect(html).toContain('href="/styles.css"');
  expect(html).toContain('Welcome to Conduit');
  expect((await testApp.fetch('/styles.css')).status).toBe(200);
  const profile = await (await testApp.fetch('/api/profiles/johndoe')).json();
  expect(profile.profile.username).toBe('johndoe');
});

it('answers the API with RealWorld bodies', async () => {
  const created = await post('/api/users', {
    user: { username: 'tester', email: 'tester@example.com', password: 'password123' },
  });
  expect(created.status).toBe(201);
  const { user } = await created.json();
  const article = await post(
    '/api/articles',
    { article: { title: 'Hello', description: 'd', body: '# Hi' } },
    user.token,
  );
  expect(article.status).toBe(201);
  const { article: saved } = await article.json();
  expect(Object.keys(saved)).toHaveLength(10);

  expect(await (await testApp.fetch('/api/user')).json()).toEqual({ errors: { token: ['is missing'] } });
  const blank = await post('/api/users', { user: { username: '', email: 'x@example.com', password: 'password123' } });
  expect(blank.status).toBe(422);
  expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

  const page = await (await testApp.fetch(`/article/${saved.slug}`)).text();
  expect(page).toContain('<h1>Hi</h1>');
});

it('signs in with a form and keeps the session in an httpOnly cookie', async () => {
  const signedIn = await testApp.submitForm('/login', { email: 'john@example.com', password: 'password123' });
  expect(signedIn.status).toBe(303);
  const cookie = signedIn.headers.get('set-cookie') ?? '';
  expect(cookie).toContain('HttpOnly');
  const session = cookie.split(';')[0] ?? '';
  const settings = await (await testApp.fetch('/settings', { headers: { Cookie: session } })).text();
  expect(settings).toContain('john@example.com');

  const refused = await testApp.submitForm('/login', { email: 'john@example.com', password: 'wrong-password' });
  expect(refused.status).toBe(422);
  expect(await refused.text()).toContain('credentials invalid');
});
