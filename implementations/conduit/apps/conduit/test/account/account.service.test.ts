import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { runInContext } from '@putnami/runtime';
import { AccountService } from '../../src/account';
import { ArticleService } from '../../src/articles';
import { BlockService } from '../../src/blocks';
import { BookmarkService } from '../../src/bookmarks';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let account: AccountService;
let bookmarks: BookmarkService;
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
  account = testApp.app.context.get(AccountService);
  bookmarks = testApp.app.context.get(BookmarkService);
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

describe('AccountService', () => {
  it('exports what a user has, then leaves nothing of them', async () => {
    const eve = await newUser('eve');
    const dan = await newUser('dan');
    const hers = await articles.create(eve.id, { title: 'Hers', description: 'd', body: 'b', tagList: ['t'] });
    const his = await articles.create(dan.id, { title: 'His', description: 'd', body: 'b' });
    await profiles.follow(eve.id, dan.name);
    await profiles.follow(dan.id, eve.name);
    await articles.favorite(eve.id, his.slug);
    await comments.add(eve.id, his.slug, 'Hi');
    await comments.add(dan.id, hers.slug, 'Hello');
    await bookmarks.add(eve.id, his.slug);
    expect(await account.exportOf(eve.id)).toMatchObject({
      user: { username: eve.name },
      articles: [{ slug: hers.slug, tagList: ['t'] }],
      comments: [{ article: his.slug, body: 'Hi' }],
      favorites: [his.slug],
      bookmarks: [{ slug: his.slug }],
      following: [dan.name],
      blocks: [],
      notifications: [
        { type: 'follow', actor: dan.name },
        { type: 'comment', article: hers.slug },
      ],
    });
    await expect(account.delete(eve.id, 'wrong-one')).rejects.toMatchObject({ status: 403 });
    await runInContext({}, () => account.delete(eve.id, 'password123'));
    expect(await users.byId(eve.id)).toBeUndefined();
    expect((await articles.get(his.slug)).favoritesCount).toBe(0);
    expect(await comments.list(his.slug)).toEqual([]);
    expect((await notifications.list(dan.id, {})).notificationsCount).toBe(0);
    expect(await account.exportOf(dan.id)).toMatchObject({ comments: [], following: [] });
    expect(await blocks.list(dan.id)).toEqual([]);
  });
});
