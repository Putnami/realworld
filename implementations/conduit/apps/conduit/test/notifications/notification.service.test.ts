import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;
let notifications: NotificationService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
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

const draft = (title: string) => ({ title, description: 'd', body: 'b' });

describe('NotificationService', () => {
  it('tells of a follow, a favorite and a comment, newest first', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, draft('Loved'));
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'Nice');
    const page = await notifications.list(author.id, {});
    expect(page.notifications.map((n) => n.type)).toEqual(['comment', 'favorite', 'follow']);
    expect(page).toMatchObject({ notificationsCount: 3, unreadCount: 3 });
    expect(page.notifications[0]).toEqual({
      id: expect.any(String),
      type: 'comment',
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
      read: false,
      actor: { username: fan.name, bio: null, image: null, following: false },
      article: { slug, title: 'Loved' },
    });
    expect(page.notifications[2]?.article).toBeNull();
    expect((await notifications.list(fan.id, {})).notificationsCount).toBe(0);
  });

  it('shows the actor and the article as they are today, seen by the reader', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, draft('Before'));
    await articles.favorite(fan.id, slug);
    await users.update(fan.id, { username: `${fan.name}_new`, bio: 'Hello' });
    await articles.update(author.id, slug, { title: 'After' });
    await profiles.follow(author.id, `${fan.name}_new`);
    const [notification] = (await notifications.list(author.id, {})).notifications;
    expect(notification?.actor).toEqual({ username: `${fan.name}_new`, bio: 'Hello', image: null, following: true });
    expect(notification?.article?.title).toBe('After');
  });

  it('notifies nobody of what they do themselves', async () => {
    const author = await newUser('au');
    const { slug } = await articles.create(author.id, draft('Mine'));
    await profiles.follow(author.id, author.name);
    await articles.favorite(author.id, slug);
    await comments.add(author.id, slug, 'Me again');
    expect(await notifications.list(author.id, {})).toEqual({
      notifications: [],
      notificationsCount: 0,
      unreadCount: 0,
    });
  });

  it('makes one notification per follow and favorite, and a new unread one after an undo', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, draft('Twice'));
    const act = async () => {
      for (let i = 0; i < 2; i++) {
        await profiles.follow(fan.id, author.name);
        await articles.favorite(fan.id, slug);
      }
    };
    await act();
    const before = await notifications.list(author.id, {});
    expect(before.notificationsCount).toBe(2);
    await notifications.markAllRead(author.id);
    await act();
    expect(await notifications.list(author.id, {})).toMatchObject({ notificationsCount: 2, unreadCount: 0 });

    await profiles.unfollow(fan.id, author.name);
    expect((await notifications.list(author.id, {})).notifications.map((n) => n.type)).toEqual(['favorite']);
    await articles.unfavorite(fan.id, slug);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);

    await act();
    const after = await notifications.list(author.id, {});
    expect(after).toMatchObject({ notificationsCount: 2, unreadCount: 2 });
    expect(before.notifications.map((n) => n.id)).not.toContain(after.notifications[0]?.id);
  });

  it('an undo leaves the notifications of others and of other articles', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const other = await newUser('ot');
    const a = await articles.create(author.id, draft('A'));
    const b = await articles.create(author.id, draft('B'));
    for (const user of [fan, other]) {
      await profiles.follow(user.id, author.name);
      await articles.favorite(user.id, a.slug);
      await articles.favorite(user.id, b.slug);
    }
    await profiles.unfollow(fan.id, author.name);
    await articles.unfavorite(fan.id, a.slug);
    const left = (await notifications.list(author.id, {})).notifications;
    expect(left.map((n) => [n.type, n.actor.username, n.article?.title])).toEqual([
      ['favorite', other.name, 'B'],
      ['favorite', other.name, 'A'],
      ['follow', other.name, undefined],
      ['favorite', fan.name, 'B'],
    ]);
  });

  it('drops the notification of a deleted comment, and all those of a deleted article', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, draft('Gone'));
    const kept = await articles.create(author.id, draft('Kept'));
    const first = await comments.add(fan.id, slug, 'One');
    await comments.add(fan.id, slug, 'Two');
    await articles.favorite(fan.id, slug);
    await articles.favorite(fan.id, kept.slug);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(4);
    await comments.delete(fan.id, slug, first.id);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(3);
    await articles.delete(author.id, slug);
    const page = await notifications.list(author.id, {});
    expect(page).toMatchObject({ notificationsCount: 1, unreadCount: 1 });
    expect(page.notifications[0]?.article?.slug).toBe(kept.slug);
  });

  it('marks one as read, also twice, and refuses those of others', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    await profiles.follow(fan.id, author.name);
    const [unread] = (await notifications.list(author.id, {})).notifications;
    const id = unread?.id ?? '';
    await expect(notifications.markRead(fan.id, id)).rejects.toMatchObject({ status: 404 });
    expect(await notifications.unreadCount(author.id)).toBe(1);
    for (let i = 0; i < 2; i++) expect(await notifications.markRead(author.id, id)).toEqual({ ...unread, read: true });
    expect(await notifications.unreadCount(author.id)).toBe(0);
    for (const unknown of [crypto.randomUUID(), 'not-an-id']) {
      await expect(notifications.markRead(author.id, unknown)).rejects.toMatchObject({
        status: 404,
        response: { errors: { notification: ['not found'] } },
      });
    }
  });

  it('pages, counts them all, and marks all as read for one user only', async () => {
    const author = await newUser('au');
    const other = await newUser('ot');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, draft('Busy'));
    for (let i = 0; i < 21; i++) await comments.add(fan.id, slug, `Comment ${i}`);
    await profiles.follow(fan.id, other.name);
    const first = await notifications.list(author.id, {});
    expect(first.notifications).toHaveLength(20);
    expect(first).toMatchObject({ notificationsCount: 21, unreadCount: 21 });
    const second = await notifications.list(author.id, { offset: 20 });
    expect(second.notifications).toHaveLength(1);
    expect(first.notifications.map((n) => n.id)).not.toContain(second.notifications[0]?.id);
    const none = await notifications.list(author.id, { limit: 0 });
    expect(none).toEqual({ notifications: [], notificationsCount: 21, unreadCount: 21 });
    await notifications.markAllRead(author.id);
    expect(await notifications.unreadCount(author.id)).toBe(0);
    expect(await notifications.unreadCount(other.id)).toBe(1);
  });

  it('undoes the follow and its notification together when a listener fails', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    profiles.onFollow(async (followerId) => {
      if (followerId === fan.id) throw new Error('listener failed');
    });
    await expect(profiles.follow(fan.id, author.name)).rejects.toThrow('listener failed');
    expect((await profiles.profile(author.name, fan.id)).following).toBe(false);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);
  });
});
