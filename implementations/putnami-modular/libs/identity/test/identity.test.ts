import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { DomainError } from 'kernel';
import { IdentityService, identityModule, userIdOfToken } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [identityModule] });
  identity = testApp.app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const errorOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainError) return { status: error.status, errors: error.errors };
    throw error;
  }
  throw new Error('expected a domain error');
};

it('registers a user, signs a token for them and logs them in', async () => {
  const user = await identity.register({ username: 'ada', email: 'ada@example.com', password: 'password123' });
  expect(user).toMatchObject({ username: 'ada', email: 'ada@example.com', bio: null, image: null });
  const id = userIdOfToken(user.token);
  expect(id).toBeString();
  expect((await identity.login('ADA@example.com', 'password123')).username).toBe('ada');
  expect(await errorOf(identity.login('ada@example.com', 'nope-nope'))).toEqual({
    status: 401,
    errors: { credentials: ['invalid'] },
  });
});

it('refuses blank, malformed and taken values', async () => {
  expect(await errorOf(identity.register({ username: '', email: 'x@example.com', password: 'p' }))).toEqual({
    status: 422,
    errors: { username: ["can't be blank"] },
  });
  expect((await errorOf(identity.register({ username: 'x', email: 'not-an-email', password: 'p' }))).errors).toEqual({
    email: ['is invalid'],
  });
  await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
  expect(await errorOf(identity.register({ username: 'grace', email: 'g2@example.com', password: 'p' }))).toEqual({
    status: 409,
    errors: { username: ['has already been taken'] },
  });
  expect(
    (await errorOf(identity.register({ username: 'g2', email: 'GRACE@example.com', password: 'p' }))).errors,
  ).toEqual({
    email: ['has already been taken'],
  });
});

it('updates the account and normalizes empty bio and image to null', async () => {
  const user = await identity.register({ username: 'linus', email: 'linus@example.com', password: 'password123' });
  const id = userIdOfToken(user.token) as string;
  expect((await identity.update(id, { bio: 'Hello', image: 'https://example.com/a.png' })).bio).toBe('Hello');
  const cleared = await identity.update(id, { bio: '', image: '' });
  expect(cleared.bio).toBeNull();
  expect(cleared.image).toBeNull();
  expect((await errorOf(identity.update(id, { password: 'short7c' }))).status).toBe(422);
  await identity.update(id, { password: 'bonjour1' });
  expect((await identity.login('linus@example.com', 'bonjour1')).username).toBe('linus');
});
