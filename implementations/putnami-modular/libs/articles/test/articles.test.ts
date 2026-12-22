import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { fieldErrors, IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { ArticleService, articlesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let articles: ArticleService;
let alice: string;
let bob: string;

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
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [articlesModule] });
  articles = testApp.app.context.get(ArticleService);
  const identity = testApp.app.context.get(IdentityService);
  await identity.register({ username: 'alice', email: 'alice@example.com', password: 'password123' });
  await identity.register({ username: 'bob', email: 'bob@example.com', password: 'password123' });
  alice = (await identity.byUsername('alice'))!.id;
  bob = (await identity.byUsername('bob'))!.id;
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

it('creates, lists, filters and updates articles', async () => {
  const first = await articles.create(alice, {
    title: 'First post',
    description: 'd',
    body: 'b',
    tagList: ['x', 'y', 'x'],
  });
  expect(first).toMatchObject({ title: 'First post', tagList: ['x', 'y'], favorited: false, favoritesCount: 0 });
  expect(first.author.username).toBe('alice');
  const second = await articles.create(alice, { title: 'First post', description: 'd', body: 'b' });
  expect(second.slug).not.toBe(first.slug);

  const all = await articles.list({ author: 'alice' });
  expect(all.articlesCount).toBe(2);
  expect(all.articles[0]?.slug).toBe(second.slug);
  expect(all.articles[0]).not.toHaveProperty('body');
  expect((await articles.list({ tag: 'y' })).articles.map((a) => a.slug)).toEqual([first.slug]);
  expect((await articles.list({ author: 'alice', limit: 1, offset: 1 })).articles.map((a) => a.slug)).toEqual([
    first.slug,
  ]);
  expect(await articles.tags()).toEqual(expect.arrayContaining(['x', 'y']));

  const updated = await articles.update(alice, first.slug, { body: 'new body' });
  expect(updated).toMatchObject({ body: 'new body', tagList: ['x', 'y'], createdAt: first.createdAt });
  expect(await errorsOf(() => articles.update(bob, first.slug, { body: 'hijack' }))).toEqual({
    article: ['forbidden'],
  });
  expect(await errorsOf(() => articles.create(alice, { title: '', description: 'd', body: 'b' }))).toEqual({
    title: ["can't be blank"],
  });
});

it('favorites, builds the feed and notifies deletions', async () => {
  const post = await articles.create(alice, { title: 'Feed me', description: 'd', body: 'b' });
  expect((await articles.favorite(bob, post.slug)).favoritesCount).toBe(1);
  expect((await articles.list({ favorited: 'bob' })).articles.map((a) => a.slug)).toEqual([post.slug]);
  expect((await articles.unfavorite(bob, post.slug)).favorited).toBe(false);

  expect((await articles.feed(bob)).articlesCount).toBe(0);
  await testApp.app.context.get(ProfileService).follow(bob, 'alice');
  const feed = await articles.feed(bob);
  expect(feed.articlesCount).toBeGreaterThanOrEqual(1);
  expect(feed.articles[0]?.author.following).toBe(true);

  const deleted: string[] = [];
  articles.onDeleted(async (id) => {
    deleted.push(id);
  });
  const id = await articles.idOf(post.slug);
  await articles.delete(alice, post.slug);
  expect(deleted).toEqual([id]);
  expect(await errorsOf(() => articles.get(post.slug))).toEqual({ article: ['not found'] });
});
