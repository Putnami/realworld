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

describe('NotificationService', () => {
  it('tells an author of a follow, a favorite and a comment, newest first', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, { title: 'News', description: 'd', body: 'b' });
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    await comments.add(fan.id, slug, 'Hi');
    await comments.add(author.id, slug, 'My own');
    const page = await notifications.list(author.id, {});
    expect(page.notifications.map((n) => n.type)).toEqual(['comment', 'favorite', 'follow']);
    expect(page.notifications[0]).toMatchObject({ actor: { username: fan.name }, article: { slug, title: 'News' } });
    expect(page).toMatchObject({ notificationsCount: 3, unreadCount: 3 });
  });

  it('marks as read, one of their own or all', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, { title: 'Read', description: 'd', body: 'b' });
    await profiles.follow(fan.id, author.name);
    await articles.favorite(fan.id, slug);
    const [first] = (await notifications.list(author.id, {})).notifications;
    await expect(notifications.markRead(fan.id, first?.id ?? '')).rejects.toMatchObject({ status: 404 });
    expect((await notifications.markRead(author.id, first?.id ?? '')).read).toBe(true);
    expect(await notifications.unreadCount(author.id)).toBe(1);
    await notifications.markAllRead(author.id);
    expect(await notifications.unreadCount(author.id)).toBe(0);
  });

  it('forgets what was undone or deleted', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const { slug } = await articles.create(author.id, { title: 'Undo', description: 'd', body: 'b' });
    await profiles.follow(fan.id, author.name);
    await profiles.unfollow(fan.id, author.name);
    const { id } = await comments.add(fan.id, slug, 'Oops');
    await comments.delete(fan.id, slug, id);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);
    await articles.favorite(fan.id, slug);
    await articles.delete(author.id, slug);
    expect((await notifications.list(author.id, {})).notificationsCount).toBe(0);
  });
});
