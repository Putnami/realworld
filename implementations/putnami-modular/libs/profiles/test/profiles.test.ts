import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { type Application, application } from '@putnami/application';
import { provision, sql } from '@putnami/database';
import { errorMessages, IdentityService, type User } from 'identity';
import { ProfileService, profilesModule } from '../src';

/** The identity domain, faked: profiles only reaches it through IdentityService. */
class FakeIdentity {
  readonly users = new Map<string, User>();
  add(username: string): User {
    const user = { id: crypto.randomUUID(), username, email: `${username}@example.com`, bio: null, image: null };
    this.users.set(user.id, user);
    return user;
  }
  async findByUsername(username: string) {
    return [...this.users.values()].find((u) => u.username === username);
  }
  async findByIds(ids: readonly string[]) {
    return new Map(ids.flatMap((id) => (this.users.has(id) ? [[id, this.users.get(id) as User] as const] : [])));
  }
}

let db: Awaited<ReturnType<typeof provision>>;
let app: Application;
let profiles: ProfileService;
const identity = new FakeIdentity();

beforeAll(async () => {
  db = await provision();
  app = application()
    .use(sql())
    .provide(IdentityService, () => identity as unknown as IdentityService)
    .use(profilesModule);
  await app.start();
  profiles = app.context.get(ProfileService);
}, 120_000);

afterAll(async () => {
  await app?.stop();
  await db?.cleanup();
});

describe('ProfileService', () => {
  it('shows a profile, following false for a stranger and for no viewer', async () => {
    const ann = identity.add('ann');
    const bob = identity.add('bob');
    expect(await profiles.get('ann')).toEqual({ username: 'ann', bio: null, image: null, following: false });
    expect((await profiles.get('ann', bob.id)).following).toBe(false);
    expect(ann.id).toBeString();
  });

  it('follows and unfollows, and lists whom a user follows', async () => {
    const cat = identity.add('cat');
    identity.add('dan');
    expect((await profiles.follow(cat.id, 'dan')).following).toBe(true);
    expect((await profiles.follow(cat.id, 'dan')).following).toBe(true);
    expect((await profiles.get('dan', cat.id)).following).toBe(true);
    expect(await profiles.followeeIds(cat.id)).toHaveLength(1);
    expect((await profiles.unfollow(cat.id, 'dan')).following).toBe(false);
    expect(await profiles.followeeIds(cat.id)).toHaveLength(0);
  });

  it('answers 404 profile not found for an unknown user', async () => {
    try {
      await profiles.get('nobody');
      throw new Error('expected a refusal');
    } catch (error) {
      expect(errorMessages(error)).toEqual(['profile not found']);
    }
  });

  it('batches the profiles of several users for one viewer', async () => {
    const eve = identity.add('eve');
    const fay = identity.add('fay');
    const gus = identity.add('gus');
    await profiles.follow(eve.id, 'fay');
    const map = await profiles.profilesFor([fay.id, gus.id, fay.id], eve.id);
    expect(map.get(fay.id)?.following).toBe(true);
    expect(map.get(gus.id)?.following).toBe(false);
  });
});
