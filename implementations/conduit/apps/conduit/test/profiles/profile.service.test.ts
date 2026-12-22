import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { ProfileService } from '../../src/profiles';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
  return { name, id: userIdOfToken(token) ?? '' };
}

describe('ProfileService', () => {
  it('follows and unfollows a user', async () => {
    const fan = await newUser('fan');
    const star = await newUser('star');
    expect((await profiles.profile(star.name, fan.id)).following).toBe(false);
    expect((await profiles.follow(fan.id, star.name)).following).toBe(true);
    expect((await profiles.profile(star.name, fan.id)).following).toBe(true);
    expect(await profiles.followedIds(fan.id)).toEqual([star.id]);
    expect((await profiles.unfollow(fan.id, star.name)).following).toBe(false);
    expect(await profiles.followedIds(fan.id)).toEqual([]);
  });

  it('undoes a follow when a listener fails', async () => {
    const fan = await newUser('fan');
    const star = await newUser('star');
    profiles.onFollowChange(async ({ followeeId }) => {
      if (followeeId === star.id) throw new Error('listener failed');
    });
    await expect(profiles.follow(fan.id, star.name)).rejects.toThrow('listener failed');
    expect(await profiles.followedIds(fan.id)).toEqual([]);
  });

  it('answers 404 for an unknown username', async () => {
    await expect(profiles.profile('nobody-here')).rejects.toMatchObject({
      status: 404,
      response: { errors: { profile: ['not found'] } },
    });
  });

  it('maps user ids to profiles seen by a viewer', async () => {
    const fan = await newUser('fan');
    const a = await newUser('a');
    const b = await newUser('b');
    await profiles.follow(fan.id, a.name);
    const map = await profiles.profilesOf([a.id, b.id], fan.id);
    expect(map.get(a.id)?.following).toBe(true);
    expect(map.get(b.id)).toMatchObject({ username: b.name, bio: null, image: null, following: false });
  });
});
