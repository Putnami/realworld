import { afterAll, beforeAll, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { renderMarkdown } from '../src/lib/markdown';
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

const json = (body: unknown, token?: string): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
  body: JSON.stringify(body),
});

it('composes the modules: registers through the API and lists the demo articles', async () => {
  const registered = await testApp.fetch(
    '/api/users',
    json({ user: { username: 'alice', email: 'alice@example.com', password: 'password123' } }),
  );
  expect(registered.status).toBe(201);
  const { user } = (await registered.json()) as { user: { token: string } };

  const created = await testApp.fetch(
    '/api/articles',
    json({ article: { title: 'Hello', description: 'd', body: 'b', tagList: ['x'] } }, user.token),
  );
  expect(created.status).toBe(201);

  const list = (await (await testApp.fetch('/api/articles?author=alice')).json()) as { articlesCount: number };
  expect(list.articlesCount).toBe(1);

  const seeded = (await (await testApp.fetch('/api/articles?author=johndoe')).json()) as { articlesCount: number };
  expect(seeded.articlesCount).toBeGreaterThan(0);
});

it('answers the RealWorld error body', async () => {
  const missing = await testApp.fetch('/api/user');
  expect(missing.status).toBe(401);
  expect(await missing.json()).toEqual({ errors: { token: ['is missing'] } });
  const unknown = await testApp.fetch('/api/articles/no-such-article');
  expect(unknown.status).toBe(404);
  expect(await unknown.json()).toEqual({ errors: { article: ['not found'] } });
});

it('renders the pages from the same services', async () => {
  const home = await (await testApp.fetch('/')).text();
  expect(home).toContain('Global Feed');
  expect(home).toContain('Welcome to Conduit');
  expect((await testApp.fetch('/article/no-such-article')).status).toBe(404);
  expect((await testApp.fetch('/profile/johndoe')).status).toBe(200);
});

it('signs in with a form and keeps the session in a cookie', async () => {
  const signedIn = await testApp.submitForm('/login', { email: 'john@example.com', password: 'password123' });
  expect(signedIn.status).toBe(303);
  expect(signedIn.headers.get('set-cookie')).toContain('conduit_session=');
  const refused = await testApp.submitForm('/login', { email: 'john@example.com', password: 'wrong-password' });
  expect(refused.status).toBe(422);
  expect(await refused.text()).toContain('error-messages');
});

it('escapes HTML in Markdown', () => {
  const html = renderMarkdown('# Title\n\nSome **bold** <script>alert(1)</script>');
  expect(html).toContain('<h1>Title</h1>');
  expect(html).toContain('<strong>bold</strong>');
  expect(html).not.toContain('<script>');
});
