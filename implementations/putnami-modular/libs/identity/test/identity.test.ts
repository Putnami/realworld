import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { fieldErrors, IdentityService, identityModule } from '../src';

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

const errorsOf = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return fieldErrors(error);
  }
  throw new Error('expected a domain error');
};

it('registers a user and logs them in', async () => {
  const user = await identity.register({ username: 'ada', email: 'ada@example.com', password: 'password123' });
  expect(user).toMatchObject({ username: 'ada', email: 'ada@example.com', bio: null, image: null });
  expect(user.token.split('.')).toHaveLength(3);
  const again = await identity.login({ email: 'ada@example.com', password: 'password123' });
  expect(again.username).toBe('ada');
});

it('refuses blank, invalid and taken fields', async () => {
  expect(
    await errorsOf(() => identity.register({ username: '', email: 'x@example.com', password: 'password123' })),
  ).toEqual({
    username: ["can't be blank"],
  });
  expect(await errorsOf(() => identity.register({ username: 'x', email: 'nope', password: 'password123' }))).toEqual({
    email: ['is invalid'],
  });
  expect(
    await errorsOf(() => identity.register({ username: 'ada', email: 'other@example.com', password: 'password123' })),
  ).toEqual({
    username: ['has already been taken'],
  });
  expect(await errorsOf(() => identity.login({ email: 'ada@example.com', password: 'wrong-password' }))).toEqual({
    credentials: ['invalid'],
  });
});

it('updates a profile and clears empty bio and image', async () => {
  const user = await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
  const found = await identity.byUsername('grace');
  expect(found?.username).toBe('grace');
  const updated = await identity.update(found!.id, { bio: 'Rear admiral', image: '' });
  expect(updated).toMatchObject({ bio: 'Rear admiral', image: null });
  expect(await errorsOf(() => identity.update(found!.id, { password: 'short' }))).toHaveProperty('password');
  expect(user.username).toBe('grace');
});
