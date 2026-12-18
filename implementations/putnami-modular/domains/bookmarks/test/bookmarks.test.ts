import { afterAll, beforeAll, expect, it } from 'bun:test';
import { composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { IdentityService, identityModule } from 'identity';
import { type DomainError, pageRequest } from 'kernel';
import { profilesModule } from 'profiles';
import { BookmarkService, bookmarksModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let articles: ArticleService;
let bookmarks: BookmarkService;

beforeAll(async () => {
  db = await provision({ sources: [] });
  testApp = await createTestApp({
    plugins: [
      sql({ autoApply: true }),
      composeModules([identityModule(), profilesModule(), articlesModule(), bookmarksModule()], { name: 'test' }),
    ],
  });
  const container = testApp.app.getActiveContext()!;
  identity = container.get(IdentityService);
  articles = container.get(ArticleService);
  bookmarks = container.get(BookmarkService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const user = async () => {
  const name = Math.random().toString(36).slice(2, 10);
  return identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
};

it('bookmarks once, lists newest first, privately, and removes', async () => {
  const [reader, other] = [await user(), await user()];
  const a = await articles.create(other.id, { title: 'A', description: 'd', body: 'b' });
  const b = await articles.create(other.id, { title: 'B', description: 'd', body: 'b' });
  const first = await bookmarks.add(reader.id, a.slug);
  expect((await bookmarks.add(reader.id, a.slug)).createdAt).toBe(first.createdAt);
  await bookmarks.add(reader.id, b.slug);
  const page = await bookmarks.list(reader.id, pageRequest());
  expect([page.total, page.items.map((x) => x.slug)]).toEqual([2, [b.slug, a.slug]]);
  expect((await bookmarks.list(reader.id, pageRequest(1, 1))).items.map((x) => x.slug)).toEqual([a.slug]);
  expect((await bookmarks.list(other.id, pageRequest())).total).toBe(0);
  expect(await bookmarks.isBookmarked(reader.id, a.slug)).toBe(true);
  await bookmarks.remove(reader.id, a.slug);
  await bookmarks.remove(reader.id, a.slug);
  expect(await bookmarks.isBookmarked(reader.id, a.slug)).toBe(false);
});

it('answers not found for an unknown article and forgets a deleted one', async () => {
  const author = await user();
  const error = await bookmarks.add(author.id, 'no-such-article').then(
    () => undefined,
    (e) => e as DomainError,
  );
  expect(error?.field).toBe('article');
  const { slug } = await articles.create(author.id, { title: 'Gone', description: 'd', body: 'b' });
  await bookmarks.add(author.id, slug);
  await articles.delete(author.id, slug);
  expect((await bookmarks.list(author.id, pageRequest())).total).toBe(0);
});
