import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { DomainError } from 'kernel';
import { IdentityService, identityModule, TokenService } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let tokens: TokenService;

beforeAll(async () => {
  db = await provision({ sources: [] });
  testApp = await createTestApp({ plugins: [sql({ autoApply: true }), identityModule()] });
  const container = testApp.app.getActiveContext();
  identity = container!.get(IdentityService);
  tokens = container!.get(TokenService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const uid = () => Math.random().toString(36).slice(2, 10);

async function rejection(promise: Promise<unknown>): Promise<DomainError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected a DomainError');
}

describe('registration', () => {
  it('registers a user and signs a token that verifies', async () => {
    const name = uid();
    const session = await identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    expect(session.username).toBe(name);
    expect(session.bio).toBeNull();
    expect(session.image).toBeNull();
    expect(tokens.verify(session.token)?.sub).toBe(String(session.id));
  });

  it('refuses blank fields, a malformed email and duplicates', async () => {
    expect((await rejection(identity.register({ username: '', email: 'a@b.co', password: 'x' }))).detail).toBe(
      "can't be blank",
    );
    expect(
      (await rejection(identity.register({ username: uid(), email: 'nope', password: 'password123' }))).field,
    ).toBe('email');
    const name = uid();
    await identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    const dup = await rejection(
      identity.register({ username: name, email: `${uid()}@example.com`, password: 'password123' }),
    );
    expect([dup.kind, dup.field]).toEqual(['conflict', 'username']);
  });
});

describe('login and update', () => {
  it('logs in with the right password only', async () => {
    const name = uid();
    await identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    expect((await identity.login({ email: `${name}@example.com`, password: 'password123' })).username).toBe(name);
    expect((await rejection(identity.login({ email: `${name}@example.com`, password: 'wrong-one' }))).kind).toBe(
      'unauthorized',
    );
  });

  it('normalizes empty bio and image to null and checks the password length', async () => {
    const name = uid();
    const { id } = await identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
    expect((await identity.update(id, { bio: 'Hello', image: 'https://example.com/a.png' })).bio).toBe('Hello');
    const cleared = await identity.update(id, { bio: '', image: null });
    expect([cleared.bio, cleared.image]).toEqual([null, null]);
    expect((await rejection(identity.update(id, { password: 'short' }))).field).toBe('password');
    expect((await rejection(identity.update(id, { email: null }))).detail).toBe("can't be blank");
  });
});
