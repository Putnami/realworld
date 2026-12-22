import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { ProfileService, profilesModule } from 'profiles';
import { BookmarkService, bookmarksModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;
let articles: ArticleService;
let bookmarks: BookmarkService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application().use(sql()).use(identityModule()).use(profilesModule()).use(articlesModule()).use(bookmarksModule()),
  });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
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

  it('leaves out the articles of a blocked author, with full pages, until the unblock', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const slugs: string[] = [];
    for (const author of [alice, bob, alice, bob]) {
      const { slug } = await articles.create(author.id, draft('Kept'));
      await bookmarks.add(alice.id, slug);
      slugs.unshift(slug);
    }
    await profiles.block(alice.id, bob.name);
    const page = await bookmarks.list(alice.id, { limit: 2 });
    expect(page.articlesCount).toBe(2);
    expect(page.articles.map((x) => x.slug)).toEqual([slugs[1], slugs[3]] as string[]);
    await profiles.unblock(alice.id, bob.name);
    expect((await bookmarks.list(alice.id, {})).articles.map((x) => x.slug)).toEqual(slugs);
  });

  it('exports the bookmarks, the oldest first, also of a blocked author, and drops them with the account', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const a = await articles.create(bob.id, draft('A'));
    const b = await articles.create(bob.id, draft('B'));
    const expected = [await bookmarks.add(alice.id, b.slug), await bookmarks.add(alice.id, a.slug)];
    const kept = await bookmarks.add(bob.id, a.slug);
    await profiles.block(alice.id, bob.name);
    expect(await bookmarks.exportOf(alice.id)).toEqual(expected);

    await users.delete(alice.id, 'password123');
    expect(await bookmarks.exportOf(alice.id)).toEqual([]);
    expect(await bookmarks.exportOf(bob.id)).toEqual([kept]);
    await expect(bookmarks.add(alice.id, a.slug)).rejects.toMatchObject({ status: 401 });
  });
});
