import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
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
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(composeModules([identityModule, profilesModule])),
  });
  const context = testApp.app.getActiveContext()!;
  identity = context.get(IdentityService);
  profiles = context.get(ProfileService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

describe('ProfileService', () => {
  it('follows and unfollows a user', async () => {
    const ada = await identity.register({ username: 'ada', email: 'ada@example.com', password: 'password123' });
    await identity.register({ username: 'alan', email: 'alan@example.com', password: 'password123' });

    expect(await profiles.get('alan')).toEqual({ username: 'alan', bio: null, image: null, following: false });
    expect((await profiles.follow(ada.id, 'alan')).following).toBe(true);
    expect((await profiles.get('alan', ada.id)).following).toBe(true);
    expect(await profiles.followeesOf(ada.id)).toHaveLength(1);

    const byId = await profiles.profilesOf([ada.id], ada.id);
    expect(byId.get(ada.id)?.username).toBe('ada');

    expect((await profiles.unfollow(ada.id, 'alan')).following).toBe(false);
    expect((await profiles.get('alan', ada.id)).following).toBe(false);
  });

  it('answers 404 profile for an unknown user', async () => {
    const error = await profiles.get('nobody').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).errors).toEqual({ profile: ['not found'] });
  });
});
