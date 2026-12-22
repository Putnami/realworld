import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService } from 'articles';
import { fieldErrors, IdentityService } from 'identity';
import { BookmarkService, bookmarksModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

const errorsOf = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return fieldErrors(error);
  }
  throw new Error('expected a domain error');
};

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [bookmarksModule] });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

it('bookmarks privately, newest first, and forgets deleted articles', async () => {
  const identity = testApp.app.context.get(IdentityService);
  const articles = testApp.app.context.get(ArticleService);
  const bookmarks = testApp.app.context.get(BookmarkService);
  await identity.register({ username: 'saver', email: 'saver@example.com', password: 'password123' });
  await identity.register({ username: 'other', email: 'other@example.com', password: 'password123' });
  const saver = (await identity.byUsername('saver'))!.id;
  const other = (await identity.byUsername('other'))!.id;
  const one = await articles.create(other, { title: 'One', description: 'd', body: 'b' });
  const two = await articles.create(other, { title: 'Two', description: 'd', body: 'b' });

  const first = await bookmarks.add(saver, one.slug);
  expect((await bookmarks.add(saver, one.slug)).createdAt).toBe(first.createdAt);
  await bookmarks.add(saver, two.slug);
  const list = await bookmarks.list(saver);
  expect(list.articlesCount).toBe(2);
  expect(list.articles.map((a) => a.slug)).toEqual([two.slug, one.slug]);
  expect(list.articles[0]).not.toHaveProperty('body');
  expect((await bookmarks.list(saver, { limit: 1, offset: 1 })).articles.map((a) => a.slug)).toEqual([one.slug]);
  expect((await bookmarks.list(other)).articlesCount).toBe(0);
  expect(await bookmarks.isBookmarked(saver, one.slug)).toBe(true);
  expect(await articles.get(one.slug, saver)).not.toHaveProperty('bookmarked');

  await bookmarks.remove(saver, one.slug);
  await bookmarks.remove(saver, one.slug);
  expect(await bookmarks.isBookmarked(saver, one.slug)).toBe(false);
  expect(await errorsOf(() => bookmarks.add(saver, 'no-such-article'))).toEqual({ article: ['not found'] });

  await articles.delete(other, two.slug);
  expect((await bookmarks.list(saver)).articlesCount).toBe(0);
});
