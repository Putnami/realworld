import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { IdentityService, identityModule } from 'identity';
import { type DomainError, pageRequest } from 'kernel';
import { ProfileService, profilesModule } from 'profiles';
import { ArticleService, articlesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let profiles: ProfileService;
let articles: ArticleService;

beforeAll(async () => {
  db = await provision({ sources: [] });
  testApp = await createTestApp({
    plugins: [
      sql({ autoApply: true }),
      composeModules([identityModule(), profilesModule(), articlesModule()], { name: 'test' }),
    ],
  });
  const container = testApp.app.getActiveContext()!;
  identity = container.get(IdentityService);
  profiles = container.get(ProfileService);
  articles = container.get(ArticleService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const user = async () => {
  const name = Math.random().toString(36).slice(2, 10);
  return identity.register({ username: name, email: `${name}@example.com`, password: 'password123' });
};

const fail = (p: Promise<unknown>) =>
  p.then(
    () => undefined,
    (e) => e as DomainError,
  );

describe('articles', () => {
  it('creates an article with its tags in order and lists it without its body', async () => {
    const author = await user();
    const created = await articles.create(author.id, {
      title: 'Hello World',
      description: 'd',
      body: 'b',
      tagList: ['zeta', 'alpha'],
    });
    expect(created.slug).toStartWith('hello-world-');
    expect(created.tagList).toEqual(['zeta', 'alpha']);
    expect(created.author.username).toBe(author.username);
    const page = await articles.list({ author: author.username }, pageRequest());
    expect(page.total).toBe(1);
    expect('body' in (page.items[0] ?? {})).toBe(false);
    expect(await articles.tags()).toContain('zeta');
  });

  it('lets only the author update or delete, and keeps tags unless given', async () => {
    const [author, other] = [await user(), await user()];
    const { slug } = await articles.create(author.id, { title: 'Mine', description: 'd', body: 'b', tagList: ['x'] });
    expect((await fail(articles.update(other.id, slug, { body: 'no' })))?.kind).toBe('forbidden');
    const updated = await articles.update(author.id, slug, { body: 'new body' });
    expect(updated.tagList).toEqual(['x']);
    expect((await articles.update(author.id, updated.slug, { tagList: [] })).tagList).toEqual([]);
    expect((await fail(articles.update(author.id, updated.slug, { tagList: null })))?.kind).toBe('validation');
    expect((await fail(articles.delete(other.id, updated.slug)))?.kind).toBe('forbidden');
    await articles.delete(author.id, updated.slug);
    expect((await fail(articles.get(updated.slug)))?.field).toBe('article');
  });

  it('counts favorites and filters by favoriting user', async () => {
    const [author, fan] = [await user(), await user()];
    const { slug } = await articles.create(author.id, { title: 'Fav', description: 'd', body: 'b' });
    const fav = await articles.favorite(fan.id, slug);
    expect([fav.favorited, fav.favoritesCount]).toEqual([true, 1]);
    expect((await articles.list({ favorited: fan.username }, pageRequest())).items.map((a) => a.slug)).toEqual([slug]);
    expect((await articles.unfavorite(fan.id, slug)).favoritesCount).toBe(0);
  });

  it('builds the feed from followed authors, newest first', async () => {
    const [reader, celeb] = [await user(), await user()];
    expect((await articles.feed(reader.id, pageRequest())).total).toBe(0);
    await profiles.follow(reader.id, celeb.username);
    const first = await articles.create(celeb.id, { title: 'One', description: 'd', body: 'b' });
    const second = await articles.create(celeb.id, { title: 'Two', description: 'd', body: 'b' });
    const feed = await articles.feed(reader.id, pageRequest(1, 0));
    expect([feed.total, feed.items[0]?.slug, feed.items[0]?.author.following]).toEqual([2, second.slug, true]);
    expect((await articles.feed(reader.id, pageRequest(1, 1))).items[0]?.slug).toBe(first.slug);
  });

  it('notifies listeners before deleting an article', async () => {
    const author = await user();
    const { slug } = await articles.create(author.id, { title: 'Doomed', description: 'd', body: 'b' });
    const { id } = await articles.resolve(slug);
    const seen: number[] = [];
    articles.onArticleDeleted((articleId) => {
      seen.push(articleId);
    });
    await articles.delete(author.id, slug);
    expect(seen).toEqual([id]);
  });
});
