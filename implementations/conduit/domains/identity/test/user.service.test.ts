import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { identityModule, UserService, userIdOfToken } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()).use(identityModule()) });
  users = testApp.app.context.get(UserService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const uid = () => crypto.randomUUID().slice(0, 8);

describe('UserService', () => {
  it('registers a user with null bio and image and a token naming them', async () => {
    const name = `ada_${uid()}`;
    const user = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    expect(user).toMatchObject({ username: name, email: `${name}@example.com`, bio: null, image: null });
    const id = userIdOfToken(user.token);
    expect(id).toBeString();
    expect((await users.byId(id ?? ''))?.username).toBe(name);
  });

  it('refuses a blank field, a malformed email and a taken username', async () => {
    const name = `bob_${uid()}`;
    await expect(users.register({ username: '', email: 'a@b.co', password: 'x' })).rejects.toMatchObject({
      response: { errors: { username: ["can't be blank"] } },
    });
    await expect(users.register({ username: name, email: 'nope', password: 'x' })).rejects.toMatchObject({
      response: { errors: { email: ['is invalid'] } },
    });
    await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    await expect(
      users.register({ username: name, email: `other_${name}@example.com`, password: 'password123' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('logs in with the right password only', async () => {
    const name = `cy_${uid()}`;
    await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    expect((await users.login({ email: `${name}@example.com`, password: 'password123' })).username).toBe(name);
    await expect(users.login({ email: `${name}@example.com`, password: 'wrong-one' })).rejects.toMatchObject({
      status: 401,
    });
  });

  it('updates the profile, turning empty strings into null and refusing short passwords', async () => {
    const name = `di_${uid()}`;
    const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    const id = userIdOfToken(token) ?? '';
    expect((await users.update(id, { bio: 'Hello', image: 'https://x.test/a.png' })).bio).toBe('Hello');
    const cleared = await users.update(id, { bio: '', image: '' });
    expect(cleared).toMatchObject({ bio: null, image: null });
    await expect(users.update(id, { password: 'short7c' })).rejects.toMatchObject({ status: 422 });
    await expect(users.update(id, { email: null })).rejects.toMatchObject({ status: 422 });
  });

  it('deletes an account with its password only, after its listeners', async () => {
    const name = `ed_${uid()}`;
    const registration = { username: name, email: `${name}@example.com`, password: 'password123' };
    const id = userIdOfToken((await users.register(registration)).token) ?? '';
    const deleted: string[] = [];
    let failing = true;
    users.onDelete(async (userId) => {
      deleted.push(userId);
      if (failing) throw new Error('listener failed');
    });
    for (const password of [undefined, ' ', 12_345_678]) {
      await expect(users.delete(id, password)).rejects.toMatchObject({
        status: 422,
        response: { errors: { password: ["can't be blank"] } },
      });
    }
    await expect(users.delete(id, 'wrong-one')).rejects.toMatchObject({
      status: 403,
      response: { errors: { password: ['is invalid'] } },
    });
    expect(deleted).toEqual([]);

    await expect(users.delete(id, 'password123')).rejects.toThrow('listener failed');
    expect(await users.byId(id)).toBeDefined();
    failing = false;
    await users.delete(id, 'password123');
    expect(deleted).toEqual([id, id]);
    expect(await users.byId(id)).toBeUndefined();
    await expect(users.delete(id, 'password123')).rejects.toMatchObject({ status: 401 });
    await expect(users.update(id, { bio: 'Back' })).rejects.toMatchObject({ status: 401 });
    expect((await users.register(registration)).username).toBe(name);
  });

  it('brings no account back with a simultaneous update', async () => {
    for (let i = 0; i < 5; i++) {
      const name = `fay_${uid()}`;
      const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
      const id = userIdOfToken(token) ?? '';
      const updates = Array.from({ length: 5 }, (_, n) => users.update(id, { bio: `Bio ${n}` }));
      const [removal] = await Promise.allSettled([users.delete(id, 'password123'), ...updates]);
      expect(removal.status).toBe('fulfilled');
      expect(await users.byId(id)).toBeUndefined();
    }
  });
});
