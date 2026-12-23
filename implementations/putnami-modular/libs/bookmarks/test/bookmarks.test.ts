import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService } from 'articles';
import { IdentityService, userIdOfToken } from 'identity';
import { type DomainError, pageOf } from 'kernel';
import { BookmarkService, bookmarksModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let bookmarks: BookmarkService;
let articles: ArticleService;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision();
  // articles, profiles and identity come from the workspace dependencies.
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [bookmarksModule] });
  bookmarks = testApp.app.context.get(BookmarkService);
  articles = testApp.app.context.get(ArticleService);
  identity = testApp.app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const register = async (username: string) =>
  userIdOfToken(
    (await identity.register({ username, email: `${username}@example.com`, password: 'password123' })).token,
  ) as string;

it('bookmarks articles once each, lists them newest first, privately, and removes them', async () => {
  const reader = await register('reader');
  const other = await register('other');
  const a = await articles.create(other, { title: 'First', description: 'd', body: 'b' });
  const b = await articles.create(other, { title: 'Second', description: 'd', body: 'b' });

  const first = await bookmarks.add(reader, a.slug);
  expect((await bookmarks.add(reader, a.slug)).createdAt).toBe(first.createdAt);
  await bookmarks.add(reader, b.slug);

  const list = await bookmarks.list(reader, pageOf());
  expect(list.articlesCount).toBe(2);
  expect(list.articles.map((x) => x.slug)).toEqual([b.slug, a.slug]);
  expect(list.articles[0]).not.toHaveProperty('body');
  expect((await bookmarks.list(reader, pageOf(1, 1))).articles.map((x) => x.slug)).toEqual([a.slug]);
  expect((await bookmarks.list(other, pageOf())).articlesCount).toBe(0);
  expect(await bookmarks.isBookmarked(reader, a.slug)).toBe(true);

  await bookmarks.remove(reader, a.slug);
  await bookmarks.remove(reader, a.slug);
  expect((await bookmarks.list(reader, pageOf())).articles.map((x) => x.slug)).toEqual([b.slug]);
});

it('answers not found for an unknown article, and forgets the bookmarks of a deleted one', async () => {
  const reader = await register('reader2');
  expect(((await bookmarks.add(reader, 'no-such-article').catch((e: unknown) => e)) as DomainError).status).toBe(404);
  const { slug } = await articles.create(reader, { title: 'Doomed', description: 'd', body: 'b' });
  await bookmarks.add(reader, slug);
  await articles.delete(reader, slug);
  expect((await bookmarks.list(reader, pageOf())).articlesCount).toBe(0);
});
