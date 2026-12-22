import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
import { BlockService } from '../../src/blocks';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let blocks: BlockService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;
let notifications: NotificationService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
  blocks = testApp.app.context.get(BlockService);
  articles = testApp.app.context.get(ArticleService);
  comments = testApp.app.context.get(CommentService);
  notifications = testApp.app.context.get(NotificationService);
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

describe('BlockService', () => {
  it('ends the follows and refuses follows, comments and favorites', async () => {
    const ann = await newUser('ann');
    const bob = await newUser('bob');
    const { slug } = await articles.create(ann.id, { title: 'Hers', description: 'd', body: 'b' });
    await profiles.follow(bob.id, ann.name);
    await profiles.follow(ann.id, bob.name);
    const first = await blocks.block(ann.id, bob.name);
    expect(await blocks.block(ann.id, bob.name)).toEqual(first);
    expect(await profiles.followedIds(bob.id)).toEqual([]);
    expect(await profiles.followedIds(ann.id)).toEqual([]);
    await expect(profiles.follow(bob.id, ann.name)).rejects.toMatchObject({ status: 403 });
    await expect(comments.add(bob.id, slug, 'Hi')).rejects.toMatchObject({ status: 403 });
    await expect(articles.favorite(bob.id, slug)).rejects.toMatchObject({ status: 403 });
    await expect(blocks.block(ann.id, ann.name)).rejects.toMatchObject({ status: 422 });
  });

  it('hides what the blocked user writes, until unblocked', async () => {
    const ann = await newUser('ann');
    const bob = await newUser('bob');
    const hers = await articles.create(ann.id, { title: 'Hers', description: 'd', body: 'b' });
    await articles.create(bob.id, { title: 'His', description: 'd', body: 'b' });
    await comments.add(bob.id, hers.slug, 'Hi');
    await blocks.block(ann.id, bob.name);
    const seen = async () => [
      (await articles.list({ author: bob.name }, ann.id)).articlesCount,
      (await comments.list(hers.slug, ann.id)).length,
      (await notifications.list(ann.id, {})).notificationsCount,
    ];
    expect(await seen()).toEqual([0, 0, 0]);
    await blocks.unblock(ann.id, bob.name);
    expect(await seen()).toEqual([1, 1, 1]);
  });
});
