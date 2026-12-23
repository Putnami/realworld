import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { IdentityService, userIdOfToken } from 'identity';
import { type DomainError, pageOf } from 'kernel';
import { ProfileService } from 'profiles';
import { ArticleService, articlesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let articles: ArticleService;
let identity: IdentityService;
let profiles: ProfileService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [articlesModule] });
  articles = testApp.app.context.get(ArticleService);
  identity = testApp.app.context.get(IdentityService);
  profiles = testApp.app.context.get(ProfileService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const register = async (username: string) =>
  userIdOfToken(
    (await identity.register({ username, email: `${username}@example.com`, password: 'password123' })).token,
  ) as string;

it('creates, updates and deletes an article with its tags', async () => {
  const author = await register('author');
  const created = await articles.create(author, {
    title: 'Hello World',
    description: 'd',
    body: 'b',
    tagList: ['b', 'a', 'b'],
  });
  expect(created.slug).toStartWith('hello-world-');
  expect(created.tagList).toEqual(['b', 'a']);
  const updated = await articles.update(author, created.slug, { body: 'new body' });
  expect(updated.body).toBe('new body');
  expect(updated.tagList).toEqual(['b', 'a']);
  expect(updated.createdAt).toBe(created.createdAt);
  expect((await articles.update(author, created.slug, { tagList: [] })).tagList).toEqual([]);
  expect(await articles.allTags()).not.toContain('a');

  const stranger = await register('stranger');
  const refused = await articles.update(stranger, created.slug, { body: 'x' }).catch((e: unknown) => e);
  expect((refused as DomainError).status).toBe(403);

  const removed: string[] = [];
  articles.onDelete(async (id) => {
    removed.push(id);
  });
  await articles.delete(author, created.slug);
  expect(removed).toHaveLength(1);
  expect(((await articles.get(created.slug).catch((e: unknown) => e)) as DomainError).status).toBe(404);
});

it('lists by tag, author and favorites, and builds the feed', async () => {
  const alice = await register('alice');
  const bob = await register('bob');
  const a1 = await articles.create(alice, { title: 'A1', description: 'd', body: 'b', tagList: ['x'] });
  await articles.create(bob, { title: 'B1', description: 'd', body: 'b', tagList: ['y'] });
  await articles.favorite(bob, a1.slug);

  expect((await articles.list({ tag: 'x' }, pageOf())).articles.map((a) => a.title)).toEqual(['A1']);
  expect((await articles.list({ author: 'bob' }, pageOf())).articlesCount).toBe(1);
  const favorited = await articles.list({ favorited: 'bob' }, pageOf(), bob);
  expect(favorited.articles[0]).toMatchObject({ title: 'A1', favorited: true, favoritesCount: 1 });
  expect((await articles.list({ author: 'nobody' }, pageOf())).articlesCount).toBe(0);

  expect((await articles.feed(bob, pageOf())).articlesCount).toBe(0);
  await profiles.follow(bob, 'alice');
  const feed = await articles.feed(bob, pageOf());
  expect(feed.articles.map((a) => a.title)).toEqual(['A1']);
  expect(feed.articles[0]?.author.following).toBe(true);
  expect(feed.articles[0]).not.toHaveProperty('body');
});

it('refuses blank fields', async () => {
  const author = await register('blank');
  const error = (await articles
    .create(author, { title: ' ', description: 'd', body: 'b' })
    .catch((e: unknown) => e)) as DomainError;
  expect(error.errors).toEqual({ title: ["can't be blank"] });
});
