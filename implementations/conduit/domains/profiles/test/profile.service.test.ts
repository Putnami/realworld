import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { ProfileService, profilesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () => application().use(sql()).use(identityModule()).use(profilesModule()),
  });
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

  it('blocks a user once and lists the blocks, newest first', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const carol = await newUser('car');
    const first = await profiles.block(alice.id, bob.name);
    expect(first).toEqual({
      username: bob.name,
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
    });
    const second = await profiles.block(alice.id, carol.name);
    expect(await profiles.block(alice.id, bob.name)).toEqual(first);
    expect(await profiles.blockList(alice.id)).toEqual({ blocks: [second, first], blocksCount: 2 });
    expect(await profiles.blockList(bob.id)).toEqual({ blocks: [], blocksCount: 0 });

    await profiles.unblock(alice.id, bob.name);
    await profiles.unblock(alice.id, bob.name);
    expect(await profiles.blockList(alice.id)).toEqual({ blocks: [second], blocksCount: 1 });
  });

  it('refuses to block oneself or an unknown user', async () => {
    const alice = await newUser('al');
    await expect(profiles.block(alice.id, alice.name)).rejects.toMatchObject({
      status: 422,
      response: { errors: { username: ["can't be yourself"] } },
    });
    await expect(profiles.block(alice.id, 'nobody-here')).rejects.toMatchObject({ status: 404 });
    await expect(profiles.unblock(alice.id, 'nobody-here')).rejects.toMatchObject({ status: 404 });
  });

  it('ends the follows both ways, tells the listeners, and restores nothing', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    await profiles.follow(alice.id, bob.name);
    await profiles.follow(bob.id, alice.name);
    const ended: string[] = [];
    profiles.onFollow(async ({ followerId, following }) => {
      if (!following) ended.push(followerId);
    });
    await profiles.block(alice.id, bob.name);
    expect(ended.sort()).toEqual([alice.id, bob.id].sort());
    await expect(profiles.follow(bob.id, alice.name)).rejects.toMatchObject({
      status: 403,
      response: { errors: { profile: ['forbidden'] } },
    });
    expect((await profiles.unfollow(bob.id, alice.name)).following).toBe(false);

    await profiles.unblock(alice.id, bob.name);
    expect(await profiles.followedIds(alice.id)).toEqual([]);
    expect(await profiles.followedIds(bob.id)).toEqual([]);
    expect((await profiles.follow(bob.id, alice.name)).following).toBe(true);
  });

  it('leaves no follow behind a simultaneous block', async () => {
    const alice = await newUser('al');
    for (let i = 0; i < 10; i++) {
      const bob = await newUser('bob');
      await Promise.allSettled([profiles.follow(bob.id, alice.name), profiles.block(alice.id, bob.name)]);
      expect(await profiles.followedIds(bob.id)).toEqual([]);
    }
  });

  it('exports the follows and the blocks, and drops them both ways with the account', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const carol = await newUser('car');
    await profiles.follow(alice.id, carol.name);
    await profiles.follow(alice.id, bob.name);
    await profiles.follow(bob.id, alice.name);
    await profiles.follow(bob.id, carol.name);
    expect(await profiles.exportOf(alice.id)).toEqual({ following: [carol.name, bob.name], blocks: [] });
    const block = await profiles.block(carol.id, alice.name);
    expect(await profiles.exportOf(carol.id)).toEqual({ following: [], blocks: [block] });

    await users.delete(alice.id, 'password123');
    expect(await profiles.followedIds(bob.id)).toEqual([carol.id]);
    expect(await profiles.blockedIds(carol.id)).toEqual([]);
    expect(await profiles.followedIds(alice.id)).toEqual([]);
    // A follow or a block that found the account before it went.
    await expect(profiles.follow(alice.id, bob.name)).rejects.toMatchObject({ status: 401 });
  });
});
