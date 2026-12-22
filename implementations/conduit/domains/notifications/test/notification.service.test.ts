import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { CommentService, commentsModule } from 'comments';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { ProfileService, profilesModule } from 'profiles';
import { NotificationService, notificationsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;
let notifications: NotificationService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql())
        .use(identityModule())
        .use(profilesModule())
        .use(articlesModule())
        .use(commentsModule())
        .use(notificationsModule()),
  });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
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

const newArticle = (authorId: string, title = 'Talk') =>
  articles.create(authorId, { title, description: 'd', body: 'b' });

const typesOf = async (userId: string) => (await notifications.list(userId, {})).notifications.map((n) => n.type);

describe('NotificationService', () => {
  it('tells an author of follows, favorites and comments, newest first', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug, title } = await newArticle(author.id);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'One');
    await comments.add(fan.id, slug, 'Two');

    const page = await notifications.list(author.id, {});
    expect(page).toMatchObject({ notificationsCount: 4, unreadCount: 4 });
    expect(page.notifications.map((n) => n.type)).toEqual(['comment', 'comment', 'favorite', 'follow']);
    const actor = { username: fan.name, bio: null, image: null, following: false };
    expect(page.notifications[0]).toEqual({
      id: expect.any(String),
      type: 'comment',
      createdAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/),
      read: false,
      actor,
      article: { slug, title },
    });
    expect(page.notifications[3]).toMatchObject({ actor, article: null });
    expect((await notifications.list(fan.id, {})).notificationsCount).toBe(0);
  });

  it('shows the actor and the article as they are today', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    await articles.favorite(fan.id, slug);
    await users.update(fan.id, { username: `${fan.name}_2`, bio: 'Hello' });
    await profiles.follow(author.id, `${fan.name}_2`);
    await articles.update(author.id, slug, { title: 'Renamed' });
    expect((await notifications.list(author.id, {})).notifications[0]).toMatchObject({
      actor: { username: `${fan.name}_2`, bio: 'Hello', following: true },
      article: { slug, title: 'Renamed' },
    });
  });

  it('notifies nobody of what they do themselves', async () => {
    const author = await newUser('au');
    const { slug } = await newArticle(author.id);
    await profiles.follow(author.id, author.name);
    await articles.favorite(author.id, slug);
    await comments.add(author.id, slug, 'Mine');
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);
  });

  it('makes one notification of a repeated follow or favorite, also of simultaneous ones', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    await Promise.all(Array.from({ length: 5 }, () => profiles.follow(fan.id, author.name)));
    await Promise.all(Array.from({ length: 5 }, () => articles.favorite(fan.id, slug)));
    await notifications.markAllRead(author.id);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    expect(await notifications.list(author.id, {})).toMatchObject({ notificationsCount: 2, unreadCount: 0 });
  });

  it('removes the notification with the follow or the favorite, and makes a new one the next time', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const other = await newUser('ot');
    const { slug } = await newArticle(author.id);
    const second = await newArticle(author.id, 'Second');
    await profiles.follow(other.id, author.name);
    await articles.favorite(other.id, slug);
    await articles.favorite(fan.id, second.slug);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    const before = await notifications.list(author.id, {});
    await notifications.markAllRead(author.id);

    await profiles.unfollow(fan.id, author.name);
    await articles.unfavorite(fan.id, slug);
    const after = await notifications.list(author.id, {});
    expect(after.notifications.map((n) => n.id)).toEqual(before.notifications.slice(2).map((n) => n.id));

    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    const again = await notifications.list(author.id, {});
    expect(again).toMatchObject({ notificationsCount: 5, unreadCount: 2 });
    expect(again.notifications.map((n) => n.read)).toEqual([false, false, true, true, true]);
  });

  it('drops the notifications of a deleted comment and of a deleted article', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    const other = await newArticle(author.id, 'Other');
    const comment = await comments.add(fan.id, slug, 'One');
    await comments.add(fan.id, slug, 'Two');
    await comments.add(fan.id, other.slug, 'Elsewhere');
    await articles.favorite(fan.id, slug);
    await profiles.follow(fan.id, author.name);
    await comments.delete(fan.id, slug, comment.id);
    expect(await typesOf(author.id)).toEqual(['follow', 'favorite', 'comment', 'comment']);
    await articles.delete(author.id, slug);
    expect(await typesOf(author.id)).toEqual(['follow', 'comment']);
  });

  it('pages the list and counts them all', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    for (let i = 0; i < 22; i++) await comments.add(fan.id, slug, `Comment ${i}`);
    const first = await notifications.list(author.id, {});
    const rest = await notifications.list(author.id, { limit: 5, offset: 20 });
    expect(first.notifications).toHaveLength(20);
    expect(rest.notifications).toHaveLength(2);
    expect(rest).toMatchObject({ notificationsCount: 22, unreadCount: 22 });
    expect(new Set([...first.notifications, ...rest.notifications].map((n) => n.id)).size).toBe(22);
    expect(await notifications.list(author.id, { limit: 0 })).toMatchObject({ notifications: [], unreadCount: 22 });
  });

  it('marks one as read, twice without error, then all of them', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    await profiles.follow(fan.id, author.name);
    await comments.add(fan.id, slug, 'One');
    await comments.add(fan.id, slug, 'Two');
    const { notifications: list } = await notifications.list(author.id, {});
    const target = list[1];
    if (!target) throw new Error('no notification');
    expect(await notifications.markRead(author.id, target.id)).toEqual({ ...target, read: true });
    expect(await notifications.markRead(author.id, target.id)).toEqual({ ...target, read: true });
    expect(await notifications.unreadCount(author.id)).toBe(2);
    await notifications.markAllRead(author.id);
    expect(await notifications.unreadCount(author.id)).toBe(0);
  });

  it('answers 404 for the notification of another user, an unknown id and a malformed one', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    await profiles.follow(fan.id, author.name);
    const [mine] = (await notifications.list(author.id, {})).notifications;
    for (const id of [mine?.id ?? '', crypto.randomUUID(), 'not-an-id']) {
      await expect(notifications.markRead(fan.id, id)).rejects.toMatchObject({
        status: 404,
        response: { errors: { notification: ['not found'] } },
      });
    }
    expect(await notifications.unreadCount(author.id)).toBe(1);
  });

  it('undoes the change when a listener fails', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    let failing = true;
    profiles.onFollow(async () => {
      if (failing) throw new Error('listener failed');
    });
    await expect(profiles.follow(fan.id, author.name)).rejects.toThrow('listener failed');
    failing = false;
    expect((await profiles.profile(author.name, fan.id)).following).toBe(false);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);
  });

  it('hides the notifications of a blocked user, and brings them back as they were', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const carol = await newUser('car');
    const { slug } = await newArticle(alice.id);
    await profiles.follow(bob.id, alice.name);
    await comments.add(carol.id, slug, 'One');
    await comments.add(bob.id, slug, 'Two');
    await articles.favorite(carol.id, slug);
    await articles.favorite(bob.id, slug);
    const hidden = (await notifications.list(alice.id, {})).notifications[0]?.id ?? '';

    await profiles.block(alice.id, bob.name);
    const page = await notifications.list(alice.id, { limit: 2 });
    expect(page).toMatchObject({ notificationsCount: 2, unreadCount: 2 });
    expect(page.notifications.map((n) => n.actor.username)).toEqual([carol.name, carol.name]);
    expect(await notifications.unreadCount(alice.id)).toBe(2);
    await expect(notifications.markRead(alice.id, hidden)).rejects.toMatchObject({ status: 404 });
    await notifications.markAllRead(alice.id);
    expect(await notifications.unreadCount(alice.id)).toBe(0);

    // The follow ended with the block; the favorite and the comment are back, still unread.
    await profiles.unblock(alice.id, bob.name);
    expect(await notifications.list(alice.id, {})).toMatchObject({ notificationsCount: 4, unreadCount: 2 });
    expect(await typesOf(alice.id)).toEqual(['favorite', 'favorite', 'comment', 'comment']);
  });

  it('exports the notifications, the oldest first, with those a block hides', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await newArticle(author.id);
    await articles.favorite(fan.id, slug);
    await notifications.markAllRead(author.id);
    await comments.add(fan.id, slug, 'One');
    const [comment, favorite] = (await notifications.list(author.id, {})).notifications;
    await profiles.block(author.id, fan.name);
    expect(await notifications.exportOf(author.id)).toEqual([
      { type: 'favorite', createdAt: favorite?.createdAt ?? '', read: true, actor: fan.name, article: slug },
      { type: 'comment', createdAt: comment?.createdAt ?? '', read: false, actor: fan.name, article: slug },
    ]);
  });

  it('drops the notifications a deleted user reads and those they caused, no other', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const other = await newUser('ot');
    const { slug } = await newArticle(author.id);
    await comments.add(fan.id, slug, 'One');
    await profiles.follow(fan.id, author.name);
    await profiles.follow(author.id, fan.name);
    await profiles.follow(other.id, author.name);
    await users.delete(fan.id, 'password123');
    expect(await notifications.exportOf(author.id)).toMatchObject([{ type: 'follow', actor: other.name }]);
    expect(await notifications.exportOf(fan.id)).toEqual([]);
  });
});
