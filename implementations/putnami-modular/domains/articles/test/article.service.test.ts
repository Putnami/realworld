import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { ProfileService, profilesModule } from 'profiles';
import { ArticleService, articlesModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;
let articles: ArticleService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(composeModules([identityModule(), profilesModule(), articlesModule()], { name: 'domains' })),
  });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
  articles = testApp.app.context.get(ArticleService);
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

const draft = (title: string, tagList: string[] = []) => ({
  title,
  description: 'About it',
  body: 'The body',
  tagList,
});

describe('ArticleService', () => {
  it('creates an article with its tags in order and a unique slug', async () => {
    const author = await newUser('au');
    const a = await articles.create(author.id, draft('Hello World', ['zeta', 'alpha']));
    const b = await articles.create(author.id, draft('Hello World'));
    expect(a.slug).not.toBe(b.slug);
    expect(a).toMatchObject({ title: 'Hello World', tagList: ['zeta', 'alpha'], favorited: false, favoritesCount: 0 });
    expect(a.author).toEqual({ username: author.name, bio: null, image: null, following: false });
    expect(await articles.allTags()).toEqual(expect.arrayContaining(['zeta', 'alpha']));
  });

  it('refuses a blank title and an update by another user', async () => {
    const author = await newUser('au');
    const other = await newUser('ot');
    await expect(articles.create(author.id, { ...draft(''), title: '' })).rejects.toMatchObject({
      status: 422,
      response: { errors: { title: ["can't be blank"] } },
    });
    const { slug } = await articles.create(author.id, draft('Mine'));
    await expect(articles.update(other.id, slug, { body: 'x' })).rejects.toMatchObject({ status: 403 });
    await expect(articles.delete(other.id, slug)).rejects.toMatchObject({ status: 403 });
  });

  it('updates tags only when given, and moves updatedAt', async () => {
    const author = await newUser('au');
    const created = await articles.create(author.id, draft('Tagged', ['one', 'two']));
    const kept = await articles.update(author.id, created.slug, { body: 'New body' });
    expect(kept.tagList).toEqual(['one', 'two']);
    expect(kept.updatedAt).not.toBe(created.updatedAt);
    expect((await articles.update(author.id, created.slug, { tagList: [] })).tagList).toEqual([]);
    await expect(articles.update(author.id, created.slug, { tagList: null })).rejects.toMatchObject({ status: 422 });
  });

  it('filters by author, tag and favorited, and counts the favorites', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const tag = `t${crypto.randomUUID().slice(0, 6)}`;
    const first = await articles.create(author.id, draft('First', [tag]));
    await articles.create(author.id, draft('Second'));
    const byAuthor = await articles.list({ author: author.name, limit: 1 });
    expect(byAuthor.articlesCount).toBe(2);
    expect(byAuthor.articles[0]?.title).toBe('Second');
    expect((await articles.list({ tag })).articles.map((a) => a.slug)).toEqual([first.slug]);
    const favored = await articles.favorite(fan.id, first.slug);
    expect(favored).toMatchObject({ favorited: true, favoritesCount: 1 });
    const page = await articles.list({ favorited: fan.name }, fan.id);
    expect(page.articlesCount).toBe(1);
    expect(page.articles[0]).toMatchObject({ slug: first.slug, favorited: true });
    expect((await articles.unfavorite(fan.id, first.slug)).favoritesCount).toBe(0);
  });

  it('builds the feed from followed authors and tells listeners about deletions', async () => {
    const author = await newUser('au');
    const reader = await newUser('rd');
    expect((await articles.feed(reader.id, {})).articlesCount).toBe(0);
    await profiles.follow(reader.id, author.name);
    const { slug } = await articles.create(author.id, draft('Followed'));
    const feed = await articles.feed(reader.id, {});
    expect(feed.articlesCount).toBe(1);
    expect(feed.articles[0]?.author.following).toBe(true);
    const deleted: string[] = [];
    articles.onDelete(async (id) => {
      deleted.push(id);
    });
    const { id } = await articles.ref(slug);
    await articles.delete(author.id, slug);
    expect(deleted).toEqual([id]);
    await expect(articles.get(slug)).rejects.toMatchObject({ status: 404 });
  });
});
