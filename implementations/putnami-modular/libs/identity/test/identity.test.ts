import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { type Application, application } from '@putnami/application';
import { provision, repositoryToken, sql } from '@putnami/database';
import { errorMessages, IdentityService, identityModule } from '../src';
import { verifyToken } from '../src/jwt';
import { UsersTable } from '../src/users.table';

let db: Awaited<ReturnType<typeof provision>>;
let app: Application;
let identity: IdentityService;

// The identity module alone, on its own isolated, migrated database.
beforeAll(async () => {
  db = await provision();
  app = application().use(sql()).use(identityModule);
  await app.start();
  identity = app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await app?.stop();
  await db?.cleanup();
});

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return errorMessages(error);
  }
  throw new Error('expected a refusal');
};

describe('IdentityService', () => {
  it('registers a user, logs them in and issues a token naming them', async () => {
    const user = await identity.register({ username: 'ada', email: 'Ada@Example.com', password: 'password123' });
    expect(user).toMatchObject({ username: 'ada', email: 'ada@example.com', bio: null, image: null });

    const logged = await identity.login({ email: 'ada@example.com', password: 'password123' });
    expect(logged.id).toBe(user.id);
    const auth = identity.authUser(logged);
    expect(Object.keys(auth).sort()).toEqual(['bio', 'email', 'image', 'token', 'username']);
    expect(await verifyToken(auth.token)).toBe(user.id);
  });

  it('refuses blank fields, a malformed email, a short password and duplicates', async () => {
    expect(await refusal(identity.register({ username: '', email: 'a@b.co', password: 'password123' }))).toEqual([
      "username can't be blank",
    ]);
    expect(await refusal(identity.register({ username: 'bob', email: 'nope', password: 'password123' }))).toEqual([
      'email is invalid',
    ]);
    expect(await refusal(identity.register({ username: 'bob', email: 'bob@b.co', password: 'short' }))).toEqual([
      'password is too short (minimum is 8 characters)',
    ]);
    expect(await refusal(identity.register({ username: 'ada', email: 'other@b.co', password: 'password123' }))).toEqual(
      ['username has already been taken'],
    );
    expect(await refusal(identity.login({ email: 'ada@example.com', password: 'wrong-password' }))).toEqual([
      'credentials invalid',
    ]);
  });

  it('updates only the fields it is given, and clears bio and image with an empty string or null', async () => {
    const user = await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
    const updated = await identity.update(user.id, { bio: 'Rear admiral', image: 'https://example.com/g.png' });
    expect(updated).toMatchObject({ username: 'grace', bio: 'Rear admiral', image: 'https://example.com/g.png' });
    const cleared = await identity.update(user.id, { bio: '', image: null });
    expect(cleared).toMatchObject({ bio: null, image: null });
    expect(await refusal(identity.update(user.id, { email: null }))).toEqual(["email can't be blank"]);
  });

  it('rejects a tampered or foreign token', async () => {
    const user = await identity.register({ username: 'linus', email: 'linus@example.com', password: 'password123' });
    const token = identity.authUser(user).token;
    expect(await verifyToken(`${token}x`)).toBeUndefined();
    expect(await verifyToken('not.a.token')).toBeUndefined();
  });

  it('keeps its repository private to the module: only IdentityService is public', () => {
    expect(() => app.context.get(repositoryToken(UsersTable))).toThrow();
    expect(app.context.get(IdentityService)).toBe(identity);
  });
});
