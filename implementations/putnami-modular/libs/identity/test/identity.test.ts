import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { DomainError } from 'kernel';
import { IdentityService, identityModule } from '../src';
import { identityMigrations } from '../src/tables';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision({ sources: identityMigrations.migrationSources() });
  testApp = await createTestApp({ app: () => application().use(sql()).use(identityModule) });
  identity = testApp.app.getActiveContext()!.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function rejection(promise: Promise<unknown>): Promise<DomainError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected a DomainError');
}

describe('IdentityService', () => {
  it('registers a user, logs it in and resolves its token', async () => {
    const user = await identity.register({ username: 'ada', email: 'Ada@Example.com', password: 'password123' });
    expect(user).toMatchObject({ username: 'ada', email: 'ada@example.com', bio: null, image: null });
    expect(user.token).toBeString();

    const logged = await identity.login({ email: 'ada@example.com', password: 'password123' });
    expect(logged.id).toBe(user.id);
    expect((await identity.authenticate(logged.token))?.username).toBe('ada');
    expect(await identity.authenticate('not.a.token')).toBeUndefined();
  });

  it('answers the RealWorld validation errors', async () => {
    expect(
      (await rejection(identity.register({ username: '', email: 'x@y.z', password: 'password123' }))).errors,
    ).toEqual({
      username: ["can't be blank"],
    });
    expect(
      (await rejection(identity.register({ username: 'x', email: 'nope', password: 'password123' }))).errors,
    ).toEqual({
      email: ['is invalid'],
    });
    const taken = await rejection(
      identity.register({ username: 'ada', email: 'other@example.com', password: 'password123' }),
    );
    expect(taken.statusCode).toBe(409);
    expect(taken.errors).toEqual({ username: ['has already been taken'] });
    const wrong = await rejection(identity.login({ email: 'ada@example.com', password: 'wrong-password' }));
    expect(wrong.statusCode).toBe(401);
    expect(wrong.errors).toEqual({ credentials: ['invalid'] });
  });

  it('updates the settings and normalizes empty texts to null', async () => {
    const user = await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
    const updated = await identity.update(user.id, { bio: 'Rear admiral', image: '' });
    expect(updated.bio).toBe('Rear admiral');
    expect(updated.image).toBeNull();
    expect((await identity.update(user.id, { bio: null })).bio).toBeNull();
    expect((await rejection(identity.update(user.id, { email: null }))).statusCode).toBe(422);
    expect((await rejection(identity.update(user.id, { password: 'short7c' }))).statusCode).toBe(422);
    await identity.update(user.id, { password: 'a-new-password' });
    expect((await identity.login({ email: 'grace@example.com', password: 'a-new-password' })).id).toBe(user.id);
  });
});
