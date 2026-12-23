import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { IdentityService, userIdOfToken } from 'identity';
import { DomainError } from 'kernel';
import { ProfileService, profilesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let profiles: ProfileService;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision();
  // identity comes from the workspace dependency that provides IdentityService.
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [profilesModule] });
  profiles = testApp.app.context.get(ProfileService);
  identity = testApp.app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const register = async (username: string) =>
  userIdOfToken(
    (await identity.register({ username, email: `${username}@example.com`, password: 'password123' })).token,
  ) as string;

it('follows and unfollows a user', async () => {
  const reader = await register('reader');
  const writer = await register('writer');
  expect((await profiles.get('writer', reader)).following).toBe(false);
  expect((await profiles.follow(reader, 'writer')).following).toBe(true);
  expect((await profiles.follow(reader, 'writer')).following).toBe(true);
  expect(await profiles.followeeIds(reader)).toEqual([writer]);
  expect((await profiles.profilesOf([writer], reader)).get(writer)?.following).toBe(true);
  expect((await profiles.unfollow(reader, 'writer')).following).toBe(false);
  expect(await profiles.followeeIds(reader)).toEqual([]);
});

it('answers not found for an unknown user', async () => {
  const error = await profiles.get('nobody').catch((e: unknown) => e);
  expect(error).toBeInstanceOf(DomainError);
  expect((error as DomainError).errors).toEqual({ profile: ['not found'] });
});
