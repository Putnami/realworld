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
  return { name, token, id: userIdOfToken(token) ?? '' };
}

async function authorAndFan() {
  const author = await newUser('au');
  const fan = await newUser('fan');
  const article = await articles.create(author.id, { title: 'Told', description: 'd', body: 'b' });
  return { author, fan, slug: article.slug };
}

const counts = async (userId: string) => {
  const { notificationsCount, unreadCount } = await notifications.list(userId, {});
  return [notificationsCount, unreadCount];
};

describe('NotificationService', () => {
  it('tells of a follow, a favorite and a comment, newest first', async () => {
    const { author, fan, slug } = await authorAndFan();
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'Nice');
    const page = await notifications.list(author.id, {});
    expect(page).toMatchObject({ notificationsCount: 3, unreadCount: 3 });
    const actor = { username: fan.name, bio: null, image: null, following: false };
    const told = { id: expect.any(String), createdAt: expect.stringMatching(/^\d{4}-.*Z$/), read: false, actor };
    const article = { slug, title: 'Told' };
    expect(page.notifications).toEqual([
      { ...told, type: 'comment', article },
      { ...told, type: 'favorite', article },
      { ...told, type: 'follow', article: null },
    ]);
    expect(await counts(fan.id)).toEqual([0, 0]);
  });

  it('shows the actor and the article as they are today, seen by the reader', async () => {
    const { author, fan, slug } = await authorAndFan();
    await articles.favorite(fan.id, slug);
    await users.update(fan.id, { username: `${fan.name}_new`, bio: 'Hi' });
    await articles.update(author.id, slug, { title: 'Retitled' });
    await profiles.follow(author.id, `${fan.name}_new`);
    const [notification] = (await notifications.list(author.id, {})).notifications;
    expect(notification?.actor).toEqual({ username: `${fan.name}_new`, bio: 'Hi', image: null, following: true });
    expect(notification?.article).toEqual({ slug, title: 'Retitled' });
  });

  it('does not tell users what they do themselves', async () => {
    const { author, slug } = await authorAndFan();
    await profiles.follow(author.id, author.name);
    await articles.favorite(author.id, slug);
    await comments.add(author.id, slug, 'Mine');
    expect(await counts(author.id)).toEqual([0, 0]);
  });

  it('makes one notification of a repeated follow or favorite, also at the same time', async () => {
    const { author, fan, slug } = await authorAndFan();
    await Promise.all([1, 2, 3].map(() => profiles.follow(fan.id, author.name)));
    await Promise.all([1, 2, 3].map(() => articles.favorite(fan.id, slug)));
    expect(await counts(author.id)).toEqual([2, 2]);
    await notifications.markAllRead(author.id);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    expect(await counts(author.id)).toEqual([2, 0]);
  });

  it('removes the notification of an undone follow or favorite, and makes a new one when redone', async () => {
    const { author, fan, slug } = await authorAndFan();
    const other = await newUser('ot');
    await articles.favorite(other.id, slug);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    const before = (await notifications.list(author.id, {})).notifications.map((n) => n.id);
    await notifications.markAllRead(author.id);
    await profiles.unfollow(fan.id, author.name);
    expect(await counts(author.id)).toEqual([2, 0]);
    await articles.unfavorite(fan.id, slug);
    expect(await counts(author.id)).toEqual([1, 0]);
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    const after = await notifications.list(author.id, {});
    expect(after).toMatchObject({ notificationsCount: 3, unreadCount: 2 });
    expect(after.notifications.map((n) => before.includes(n.id))).toEqual([false, false, true]);
  });

  it('makes one per comment, and drops the one of a deleted comment', async () => {
    const { author, fan, slug } = await authorAndFan();
    const first = await comments.add(fan.id, slug, 'One');
    await comments.add(fan.id, slug, 'Two');
    expect(await counts(author.id)).toEqual([2, 2]);
    await comments.delete(fan.id, slug, first.id);
    expect(await counts(author.id)).toEqual([1, 1]);
  });

  it('drops all those of a deleted article, and only those', async () => {
    const { author, fan, slug } = await authorAndFan();
    const kept = await articles.create(author.id, { title: 'Kept', description: 'd', body: 'b' });
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'Soon gone');
    await articles.favorite(fan.id, kept.slug);
    await articles.delete(author.id, slug);
    const page = await notifications.list(author.id, {});
    expect(page.notificationsCount).toBe(2);
    expect(page.notifications.map((n) => n.article?.title)).toEqual(['Kept', undefined]);
  });

  it('counts all of them whatever the page', async () => {
    const { author, fan, slug } = await authorAndFan();
    for (let i = 0; i < 21; i++) await comments.add(fan.id, slug, `Comment ${i}`);
    const all = (await notifications.list(author.id, { limit: 100 })).notifications.map((n) => n.id);
    expect(all).toHaveLength(21);
    const ids = async (query: { limit?: number; offset?: number }) => {
      const page = await notifications.list(author.id, query);
      expect(page).toMatchObject({ notificationsCount: 21, unreadCount: 21 });
      return page.notifications.map((n) => n.id);
    };
    expect(await ids({})).toEqual(all.slice(0, 20));
    expect(await ids({ offset: 20 })).toEqual(all.slice(20));
    expect(await ids({ limit: 2, offset: 1 })).toEqual(all.slice(1, 3));
    expect(await ids({ limit: 0 })).toEqual([]);
  });

  it('marks one as read, twice without error, for its user only', async () => {
    const { author, fan, slug } = await authorAndFan();
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'Hello');
    const [comment] = (await notifications.list(author.id, {})).notifications;
    const id = comment?.id ?? '';
    await expect(notifications.markRead(fan.id, id)).rejects.toMatchObject({
      status: 404,
      response: { errors: { notification: ['not found'] } },
    });
    await expect(notifications.markRead(author.id, crypto.randomUUID())).rejects.toMatchObject({ status: 404 });
    await expect(notifications.markRead(author.id, 'not-an-id')).rejects.toMatchObject({ status: 404 });
    expect(await counts(author.id)).toEqual([2, 2]);
    const read = { ...comment, read: true };
    expect(await notifications.markRead(author.id, id)).toEqual(read as never);
    expect(await notifications.markRead(author.id, id)).toEqual(read as never);
    expect(await counts(author.id)).toEqual([2, 1]);
  });

  it('marks all as read, of one user', async () => {
    const { author, fan, slug } = await authorAndFan();
    await articles.favorite(fan.id, slug);
    await profiles.follow(fan.id, author.name);
    await profiles.follow(author.id, fan.name);
    await notifications.markAllRead(author.id);
    expect(await counts(author.id)).toEqual([2, 0]);
    expect(await notifications.unreadCount(fan.id)).toBe(1);
  });
});

describe('the notifications page', () => {
  it('shows the last page for a page past it', async () => {
    const { author, fan } = await authorAndFan();
    await profiles.follow(fan.id, author.name);
    const response = await testApp.fetch('/notifications?page=9', {
      redirect: 'manual',
      headers: { Cookie: `session=${author.token}` },
    });
    expect(response.headers.get('location')).toBe('/notifications');
  });
});
