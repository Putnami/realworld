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

it('registers a user, publishes an article and lists it in the API and on the home page', async () => {
  const registered = await post('/api/users', {
    user: { username: 'ada', email: 'ada@example.com', password: 'password123' },
  });
  expect(registered.status).toBe(201);
  const { user } = (await registered.json()) as { user: { token: string; bio: null } };
  expect(user.bio).toBeNull();

  const created = await post(
    '/api/articles',
    { article: { title: 'Notes on the Engine', description: 'Analytical', body: '# Hi', tagList: ['math'] } },
    user.token,
  );
  expect(created.status).toBe(201);
  const { article } = (await created.json()) as { article: { slug: string; tagList: string[] } };
  expect(article.tagList).toEqual(['math']);

  const list = (await (await testApp.fetch('/api/articles?tag=math')).json()) as { articlesCount: number };
  expect(list.articlesCount).toBe(1);

  const home = await (await testApp.fetch('/')).text();
  expect(home).toContain('Notes on the Engine');
  expect(home).toContain('/styles.css');
});

it('answers the RealWorld error shapes', async () => {
  const blank = await post('/api/users', { user: { username: '', email: 'x@example.com', password: 'password123' } });
  expect(blank.status).toBe(422);
  expect(await blank.json()).toEqual({ errors: { username: ["can't be blank"] } });

  const anonymous = await testApp.fetch('/api/user');
  expect(anonymous.status).toBe(401);
  expect(await anonymous.json()).toEqual({ errors: { token: ['is missing'] } });

  const missing = await testApp.fetch('/api/articles/no-such-article');
  expect(missing.status).toBe(404);
});

it('seeds the demo user johndoe', async () => {
  const profile = await testApp.fetch('/api/profiles/johndoe');
  expect(profile.status).toBe(200);
});

it('signs in through the login form and keeps the session in an httpOnly cookie', async () => {
  const response = await testApp.submitForm('/login', { email: 'ada@example.com', password: 'password123' });
  expect(response.status).toBe(303);
  expect(response.headers.get('set-cookie')).toContain('HttpOnly');
});
