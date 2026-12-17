import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { IdentityService, identityModule } from 'identity';
import type { DomainError } from 'kernel';
import { profilesModule } from 'profiles';
import { BookmarkService, bookmarksModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let articles: ArticleService;
let bookmarks: BookmarkService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(composeModules([identityModule, profilesModule, articlesModule, bookmarksModule])),
  });
  const context = testApp.app.getActiveContext()!;
  identity = context.get(IdentityService);
  articles = context.get(ArticleService);
  bookmarks = context.get(BookmarkService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const page = { limit: 20, offset: 0 };

describe('BookmarkService', () => {
  it('bookmarks articles privately, newest first, once each', async () => {
    const reader = await identity.register({
      username: 'reader',
      email: 'reader@example.com',
      password: 'password123',
    });
    const other = await identity.register({ username: 'other', email: 'other@example.com', password: 'password123' });
    const one = await articles.create(other.id, { title: 'One', description: 'd', body: 'b' });
    const two = await articles.create(other.id, { title: 'Two', description: 'd', body: 'b' });

    const first = await bookmarks.bookmark(reader.id, one.slug);
    expect(first.slug).toBe(one.slug);
    expect((await bookmarks.bookmark(reader.id, one.slug)).createdAt).toBe(first.createdAt);
    await bookmarks.bookmark(reader.id, two.slug);

    const list = await bookmarks.list(reader.id, page);
    expect(list.articlesCount).toBe(2);
    expect(list.articles.map((a) => a.slug)).toEqual([two.slug, one.slug]);
    expect((await bookmarks.list(reader.id, { limit: 1, offset: 1 })).articles.map((a) => a.slug)).toEqual([one.slug]);
    expect((await bookmarks.list(other.id, page)).articlesCount).toBe(0);
    expect(await bookmarks.isBookmarked(reader.id, one.slug)).toBe(true);

    await bookmarks.unbookmark(reader.id, one.slug);
    await bookmarks.unbookmark(reader.id, one.slug);
    expect(await bookmarks.isBookmarked(reader.id, one.slug)).toBe(false);
  });

  it('answers 404 article for an unknown slug and forgets a deleted article', async () => {
    const reader = await identity.register({
      username: 'reader2',
      email: 'reader2@example.com',
      password: 'password123',
    });
    const error = (await bookmarks.bookmark(reader.id, 'no-such-article').catch((e: unknown) => e)) as DomainError;
    expect(error.errors).toEqual({ article: ['not found'] });

    const article = await articles.create(reader.id, { title: 'Short-lived', description: 'd', body: 'b' });
    await bookmarks.bookmark(reader.id, article.slug);
    await articles.delete(reader.id, article.slug);
    expect((await bookmarks.list(reader.id, page)).articlesCount).toBe(0);
  });
});
