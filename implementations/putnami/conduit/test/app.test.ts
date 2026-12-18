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

const post = (path: string, body: unknown, token?: string) =>
  testApp.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: JSON.stringify(body),
  });

it('registers a user, publishes an article and lists it by tag', async () => {
  const registered = await post('/api/users', {
    user: { username: 'ada', email: 'ada@example.com', password: 'password123' },
  });
  expect(registered.status).toBe(201);
  const { user } = (await registered.json()) as { user: { token: string; bio: string | null } };
  expect(user.bio).toBeNull();

  const created = await post(
    '/api/articles',
    { article: { title: 'Notes on the engine', description: 'd', body: 'b', tagList: ['math'] } },
    user.token,
  );
  expect(created.status).toBe(201);

  const listed = (await (await testApp.fetch('/api/articles?tag=math')).json()) as {
    articles: { title: string; body?: string }[];
    articlesCount: number;
  };
  expect(listed.articlesCount).toBe(1);
  expect(listed.articles[0]?.title).toBe('Notes on the engine');
  expect(listed.articles[0]?.body).toBeUndefined();
});

it('answers validation and authentication errors in the RealWorld shape', async () => {
  const blank = await post('/api/users', { user: { username: '', email: 'x@example.com', password: 'password123' } });
  expect(blank.status).toBe(422);
  expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

  const anonymous = await testApp.fetch('/api/user');
  expect(anonymous.status).toBe(401);
  expect(await anonymous.json()).toEqual({ errors: { token: ['is missing'] } });
});

it('renders the home page with the seeded demo author', async () => {
  const home = await testApp.fetch('/');
  expect(home.status).toBe(200);
  const html = await home.text();
  expect(html).toContain('class="navbar-brand"');
  expect(html).toContain('johndoe');
  expect(html).toContain('/styles.css');
});

it('signs in through the login form and keeps the session in an httpOnly cookie', async () => {
  const signedIn = await testApp.submitForm('/login', { email: 'ada@example.com', password: 'password123' });
  expect(signedIn.status).toBe(303);
  expect(signedIn.headers.get('location')).toBe('/');
  expect(signedIn.headers.get('set-cookie')).toContain('HttpOnly');

  const refused = await testApp.submitForm('/login', { email: 'ada@example.com', password: 'wrong-password' });
  expect(refused.status).toBe(422);
  expect(await refused.text()).toContain('credentials invalid');
});
