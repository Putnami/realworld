import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
import { BookmarkService } from '../../src/bookmarks';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let articles: ArticleService;
let bookmarks: BookmarkService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  users = testApp.app.context.get(UserService);
  articles = testApp.app.context.get(ArticleService);
  bookmarks = testApp.app.context.get(BookmarkService);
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

describe('BookmarkService', () => {
  it('keeps the first bookmark and lists the newest first', async () => {
    const reader = await newUser('rd');
    const a = await articles.create(reader.id, draft('A'));
    const b = await articles.create(reader.id, draft('B'));
    const first = await bookmarks.add(reader.id, a.slug);
    expect((await bookmarks.add(reader.id, a.slug)).createdAt).toBe(first.createdAt);
    await bookmarks.add(reader.id, b.slug);
    const page = await bookmarks.list(reader.id, {});
    expect(page.articlesCount).toBe(2);
    expect(page.articles.map((x) => x.slug)).toEqual([b.slug, a.slug]);
    expect((await bookmarks.list(reader.id, { limit: 1, offset: 1 })).articles.map((x) => x.slug)).toEqual([a.slug]);
    expect(await bookmarks.isBookmarked(reader.id, a.slug)).toBe(true);
  });

  it('lists the newest first also within one millisecond', async () => {
    const reader = await newUser('rd');
    const newest: string[] = [];
    for (let i = 0; i < 20; i++) newest.unshift((await articles.create(reader.id, draft(`Quick ${i}`))).slug);
    for (const slug of newest.toReversed()) await bookmarks.add(reader.id, slug);
    expect((await bookmarks.list(reader.id, {})).articles.map((x) => x.slug)).toEqual(newest);
  });

  it('keeps bookmarks private and removes them, twice without error', async () => {
    const reader = await newUser('rd');
    const other = await newUser('ot');
    const { slug } = await articles.create(reader.id, draft('Private'));
    await bookmarks.add(reader.id, slug);
    expect((await bookmarks.list(other.id, {})).articlesCount).toBe(0);
    await bookmarks.remove(reader.id, slug);
    await bookmarks.remove(reader.id, slug);
    expect((await bookmarks.list(reader.id, {})).articlesCount).toBe(0);
    await expect(bookmarks.add(reader.id, 'no-such-article')).rejects.toMatchObject({ status: 404 });
  });

  it('drops the bookmarks of a deleted article', async () => {
    const reader = await newUser('rd');
    const { slug } = await articles.create(reader.id, draft('Gone'));
    await bookmarks.add(reader.id, slug);
    await articles.delete(reader.id, slug);
    expect((await bookmarks.list(reader.id, {})).articlesCount).toBe(0);
  });
});
