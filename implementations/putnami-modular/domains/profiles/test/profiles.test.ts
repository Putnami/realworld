import { afterAll, beforeAll, expect, it } from 'bun:test';
import { composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { IdentityService, identityModule } from 'identity';
import { DomainError } from 'kernel';
import { ProfileService, profilesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let profiles: ProfileService;

beforeAll(async () => {
  // An empty isolated database: each module applies its own migrations at start, as in the application.
  db = await provision({ sources: [] });
  testApp = await createTestApp({
    plugins: [sql({ autoApply: true }), composeModules([identityModule(), profilesModule()], { name: 'test' })],
  });
  const container = testApp.app.getActiveContext()!;
  identity = container.get(IdentityService);
  profiles = container.get(ProfileService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const user = async () => {
  const name = Math.random().toString(36).slice(2, 10);
  return identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
};

it('follows and unfollows a user', async () => {
  const [a, b] = [await user(), await user()];
  expect((await profiles.get(b.username, a.id)).following).toBe(false);
  expect((await profiles.follow(a.id, b.username)).following).toBe(true);
  expect(await profiles.followedUserIds(a.id)).toEqual([b.id]);
  expect((await profiles.byUserIds([b.id], a.id)).get(b.id)?.following).toBe(true);
  expect((await profiles.unfollow(a.id, b.username)).following).toBe(false);
});

it('answers not found for an unknown username', async () => {
  const error = await profiles.get('nobody-here').catch((e) => e);
  expect(error).toBeInstanceOf(DomainError);
  expect((error as DomainError).field).toBe('profile');
});
