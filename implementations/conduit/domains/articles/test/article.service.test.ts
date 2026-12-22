import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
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
    app: () => application().use(sql()).use(identityModule()).use(profilesModule()).use(articlesModule()),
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

  it('leaves the articles of a blocked author out of every list, for the blocker only', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const carol = await newUser('car');
    const tag = `t${crypto.randomUUID().slice(0, 8)}`;
    const slugs: string[] = [];
    for (const author of [carol, bob, carol, bob, carol]) {
      const { slug } = await articles.create(author.id, draft(`Post ${tag}`, [tag]));
      await articles.favorite(carol.id, slug);
      slugs.unshift(slug);
    }
    const [c3, b2, c2, b1, c1] = slugs;
    await profiles.follow(alice.id, carol.name);
    await profiles.block(alice.id, bob.name);
    // Alice may follow Bob again: her feed still leaves him out.
    await profiles.follow(alice.id, bob.name);

    const lists = (viewer: string, window: { limit?: number; offset?: number } = {}) => [
      articles.list({ tag, ...window }, viewer),
      articles.list({ favorited: carol.name, ...window }, viewer),
      articles.search({ words: [tag], ...window }, viewer),
      articles.search({ words: [tag], popularity: new Map(), ...window }, viewer),
    ];
    const seen = async (page: ReturnType<typeof articles.list>) => {
      const { articles: items, articlesCount } = await page;
      return { slugs: items.map((item) => item.slug), articlesCount };
    };
    for (const page of [...lists(alice.id), articles.feed(alice.id, {})]) {
      expect(await seen(page)).toEqual({ slugs: [c3, c2, c1] as string[], articlesCount: 3 });
    }
    for (const page of [...lists(alice.id, { limit: 2 }), articles.feed(alice.id, { limit: 2 })]) {
      expect(await seen(page)).toEqual({ slugs: [c3, c2] as string[], articlesCount: 3 });
    }
    for (const page of [...lists(bob.id), ...lists(carol.id)]) {
      expect(await seen(page)).toEqual({ slugs: [c3, b2, c2, b1, c1] as string[], articlesCount: 5 });
    }
    expect(await articles.list({ author: bob.name }, alice.id)).toEqual({ articles: [], articlesCount: 0 });
    expect((await articles.list({ author: bob.name })).articlesCount).toBe(2);
    expect((await articles.list({}, alice.id)).articlesCount).toBe((await articles.list({})).articlesCount - 2);
    expect((await articles.get(b1 as string, alice.id)).slug).toBe(b1 as string);

    await profiles.unblock(alice.id, bob.name);
    expect((await articles.list({ tag }, alice.id)).articlesCount).toBe(5);
  });

  it('refuses the favorite of a blocked user, who keeps and can take back the earlier ones', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const kept = await articles.create(alice.id, draft('Kept'));
    const other = await articles.create(alice.id, draft('Other'));
    await articles.favorite(bob.id, kept.slug);
    await profiles.block(alice.id, bob.name);
    await expect(articles.favorite(bob.id, other.slug)).rejects.toMatchObject({
      status: 403,
      response: { errors: { article: ['forbidden'] } },
    });
    expect(await articles.get(kept.slug, bob.id)).toMatchObject({ favorited: true, favoritesCount: 1 });
    expect((await articles.unfavorite(bob.id, kept.slug)).favorited).toBe(false);
    const theirs = await articles.create(bob.id, draft('Theirs'));
    expect((await articles.favorite(alice.id, theirs.slug)).favorited).toBe(true);
  });

  it('exports the articles and favorites of a user, the oldest first, also those of a blocked author', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const mine = await articles.create(alice.id, draft('Mine', ['zeta', 'alpha']));
    const theirs = await articles.create(bob.id, draft('Theirs'));
    await articles.favorite(alice.id, theirs.slug);
    await articles.favorite(alice.id, mine.slug);
    await profiles.block(alice.id, bob.name);
    const { slug, title, description, body, tagList, createdAt, updatedAt } = mine;
    expect(await articles.exportOf(alice.id)).toEqual({
      articles: [{ slug, title, description, body, tagList, createdAt, updatedAt }],
      favorites: [theirs.slug, mine.slug],
    });
    expect(await articles.exportOf(bob.id)).toMatchObject({ articles: [{ slug: theirs.slug }], favorites: [] });
  });

  it('drops the articles and favorites of a deleted user, and tells the listeners', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const gone = await articles.create(alice.id, draft('Gone', [`tag-${alice.name}`]));
    const kept = await articles.create(bob.id, draft('Kept'));
    await articles.favorite(alice.id, kept.slug);
    await articles.favorite(bob.id, kept.slug);
    await articles.favorite(bob.id, gone.slug);
    const { id } = await articles.ref(gone.slug);
    const deleted: string[] = [];
    articles.onDelete(async (articleId) => {
      deleted.push(articleId);
    });
    await users.delete(alice.id, 'password123');
    expect(deleted).toEqual([id]);
    await expect(articles.get(gone.slug)).rejects.toMatchObject({ status: 404 });
    expect(await articles.allTags()).not.toContain(`tag-${alice.name}`);
    expect((await articles.get(kept.slug)).favoritesCount).toBe(1);
    expect((await articles.exportOf(bob.id)).favorites).toEqual([kept.slug]);
    await expect(articles.create(alice.id, draft('Late'))).rejects.toMatchObject({ status: 401 });
  });
});
