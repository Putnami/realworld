import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { fieldErrors, IdentityService } from 'identity';
import { ProfileService, profilesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let profiles: ProfileService;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [profilesModule] });
  profiles = testApp.app.context.get(ProfileService);
  identity = testApp.app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

it('follows and unfollows a user', async () => {
  await identity.register({ username: 'reader', email: 'reader@example.com', password: 'password123' });
  await identity.register({ username: 'writer', email: 'writer@example.com', password: 'password123' });
  const reader = (await identity.byUsername('reader'))!;
  const writer = (await identity.byUsername('writer'))!;

  expect(await profiles.get('writer', reader.id)).toEqual({
    username: 'writer',
    bio: null,
    image: null,
    following: false,
  });
  expect((await profiles.follow(reader.id, 'writer')).following).toBe(true);
  expect((await profiles.follow(reader.id, 'writer')).following).toBe(true);
  expect(await profiles.followeeIds(reader.id)).toEqual([writer.id]);
  expect((await profiles.profilesOf([writer.id], reader.id)).get(writer.id)?.following).toBe(true);
  expect((await profiles.get('writer')).following).toBe(false);
  expect((await profiles.unfollow(reader.id, 'writer')).following).toBe(false);
  expect(await profiles.followeeIds(reader.id)).toEqual([]);
});

it('answers an unknown profile with not found', async () => {
  try {
    await profiles.get('nobody');
    throw new Error('expected not found');
  } catch (error) {
    expect(fieldErrors(error)).toEqual({ profile: ['not found'] });
  }
});
