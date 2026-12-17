import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { IdentityService, identityModule } from 'identity';
import type { DomainError } from 'kernel';
import { ProfileService, profilesModule } from 'profiles';
import { ArticleEvents, ArticleService, articlesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let profiles: ProfileService;
let articles: ArticleService;
let events: ArticleEvents;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(composeModules([identityModule, profilesModule, articlesModule])),
  });
  const context = testApp.app.getActiveContext()!;
  identity = context.get(IdentityService);
  profiles = context.get(ProfileService);
  articles = context.get(ArticleService);
  events = context.get(ArticleEvents);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const errorOf = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (e: unknown) => e as DomainError,
  );

describe('ArticleService', () => {
  it('creates, reads, updates and deletes an article', async () => {
    const ada = await identity.register({ username: 'ada', email: 'ada@example.com', password: 'password123' });
    const created = await articles.create(ada.id, {
      title: 'How to train your dragon',
      description: 'Ever wonder how?',
      body: 'Very carefully.',
      tagList: ['dragons', 'training', 'dragons'],
    });
    expect(created.slug).toBe('how-to-train-your-dragon');
    expect(created.tagList).toEqual(['dragons', 'training']);
    expect(created.author).toEqual({ username: 'ada', bio: null, image: null, following: false });

    const twin = await articles.create(ada.id, { title: 'How to train your dragon', description: 'd', body: 'b' });
    expect(twin.slug).not.toBe(created.slug);

    const updated = await articles.update(ada.id, created.slug, { body: 'With patience.', tagList: [] });
    expect(updated.body).toBe('With patience.');
    expect(updated.tagList).toEqual([]);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt).not.toBe(created.updatedAt);

    const deletedIds: string[] = [];
    events.onDeleted(async (id) => {
      deletedIds.push(id);
    });
    await articles.delete(ada.id, created.slug);
    expect(deletedIds).toHaveLength(1);
    expect((await errorOf(articles.get(created.slug)))?.errors).toEqual({ article: ['not found'] });
  });

  it('refuses blank fields and another author', async () => {
    const alan = await identity.register({ username: 'alan', email: 'alan@example.com', password: 'password123' });
    expect((await errorOf(articles.create(alan.id, { title: '', description: 'd', body: 'b' })))?.errors).toEqual({
      title: ["can't be blank"],
    });
    const article = await articles.create(alan.id, { title: 'Computing machinery', description: 'd', body: 'b' });
    const grace = await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
    const refused = await errorOf(articles.delete(grace.id, article.slug));
    expect(refused?.statusCode).toBe(403);
    expect((await errorOf(articles.update(alan.id, article.slug, { tagList: null })))?.statusCode).toBe(422);
  });

  it('lists, filters, favorites and builds the feed', async () => {
    const author = await identity.register({ username: 'linus', email: 'linus@example.com', password: 'password123' });
    const reader = await identity.register({
      username: 'reader',
      email: 'reader@example.com',
      password: 'password123',
    });
    const first = await articles.create(author.id, {
      title: 'First',
      description: 'd',
      body: 'b',
      tagList: ['kernel'],
    });
    await articles.create(author.id, { title: 'Second', description: 'd', body: 'b' });

    const byAuthor = await articles.list({ author: 'linus', limit: 1, offset: 0 });
    expect(byAuthor.articlesCount).toBe(2);
    expect(byAuthor.articles[0]?.title).toBe('Second');
    expect((await articles.list({ author: 'linus', limit: 1, offset: 1 })).articles[0]?.title).toBe('First');
    expect((await articles.list({ tag: 'kernel', limit: 20, offset: 0 })).articles.map((a) => a.slug)).toEqual([
      first.slug,
    ]);
    expect(await articles.tags()).toContain('kernel');

    const favorited = await articles.favorite(reader.id, first.slug);
    expect(favorited.favorited).toBe(true);
    expect(favorited.favoritesCount).toBe(1);
    expect((await articles.list({ favorited: 'reader', limit: 20, offset: 0 })).articlesCount).toBe(1);
    expect((await articles.unfavorite(reader.id, first.slug)).favoritesCount).toBe(0);

    expect((await articles.feed(reader.id, { limit: 20, offset: 0 })).articlesCount).toBe(0);
    await profiles.follow(reader.id, 'linus');
    const feed = await articles.feed(reader.id, { limit: 20, offset: 0 });
    expect(feed.articlesCount).toBe(2);
    expect(feed.articles[0]?.author.following).toBe(true);
  });
});

describe('ArticleService.byIds', () => {
  it('answers the articles of the given ids, in their order', async () => {
    const author = await identity.register({
      username: 'ordered',
      email: 'ordered@example.com',
      password: 'password123',
    });
    const first = await articles.create(author.id, { title: 'Ordered one', description: 'd', body: 'b' });
    const second = await articles.create(author.id, { title: 'Ordered two', description: 'd', body: 'b' });
    const ids = await Promise.all([articles.idOf(second.slug), articles.idOf(first.slug)]);
    const found = await articles.byIds([...ids, crypto.randomUUID()]);
    expect(found.map((a) => a.slug)).toEqual([second.slug, first.slug]);
    expect(await articles.byIds([])).toEqual([]);
  });
});
