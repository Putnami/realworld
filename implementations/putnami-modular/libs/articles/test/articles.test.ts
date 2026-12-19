import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { type Application, application } from '@putnami/application';
import { provision, sql } from '@putnami/database';
import { errorMessages, IdentityService, type User } from 'identity';
import { type Profile, ProfileService } from 'profiles';
import { type ArticleRef, ArticleService, articlesModule } from '../src';

/** The identity and profiles domains, faked: articles only reaches them through their services. */
class FakeIdentity {
  readonly users = new Map<string, User>();
  add(username: string): User {
    const user = { id: crypto.randomUUID(), username, email: `${username}@example.com`, bio: null, image: null };
    this.users.set(user.id, user);
    return user;
  }
  async findByUsername(username: string) {
    return [...this.users.values()].find((u) => u.username === username);
  }
}

class FakeProfiles {
  readonly follows = new Set<string>();
  constructor(private readonly identity: FakeIdentity) {}
  async followeeIds(viewerId: string) {
    return [...this.follows].filter((f) => f.startsWith(`${viewerId}>`)).map((f) => f.split('>')[1] as string);
  }
  async profilesFor(ids: readonly string[], viewerId?: string) {
    const map = new Map<string, Profile>();
    for (const id of ids) {
      const user = this.identity.users.get(id);
      if (user)
        map.set(id, {
          username: user.username,
          bio: null,
          image: null,
          following: this.follows.has(`${viewerId}>${id}`),
        });
    }
    return map;
  }
}

let db: Awaited<ReturnType<typeof provision>>;
let app: Application;
let articles: ArticleService;
const identity = new FakeIdentity();
const profiles = new FakeProfiles(identity);

beforeAll(async () => {
  db = await provision();
  app = application()
    .use(sql())
    .provide(IdentityService, () => identity as unknown as IdentityService)
    .provide(ProfileService, () => profiles as unknown as ProfileService)
    .use(articlesModule);
  await app.start();
  articles = app.context.get(ArticleService);
}, 120_000);

afterAll(async () => {
  await app?.stop();
  await db?.cleanup();
});

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return errorMessages(error);
  }
  throw new Error('expected a refusal');
};

describe('ArticleService', () => {
  it('creates an article with ordered tags and a unique slug per title', async () => {
    const ann = identity.add('ann');
    const first = await articles.create(ann.id, {
      title: 'Hello World',
      description: 'd',
      body: 'b',
      tagList: ['z', 'a', 'z'],
    });
    const second = await articles.create(ann.id, { title: 'Hello World', description: 'd', body: 'b' });
    expect(first.slug).toBe('hello-world');
    expect(second.slug).not.toBe(first.slug);
    expect(first.tagList).toEqual(['z', 'a']);
    expect(first).toMatchObject({ favorited: false, favoritesCount: 0, author: { username: 'ann', following: false } });
  });

  it('refuses blank fields and a tag list that is not a list', async () => {
    const bob = identity.add('bob');
    expect(await refusal(articles.create(bob.id, { title: '', description: 'd', body: 'b' }))).toEqual([
      "title can't be blank",
    ]);
    const article = await articles.create(bob.id, { title: 'Tags', description: 'd', body: 'b', tagList: ['x'] });
    expect(await refusal(articles.update(bob.id, article.slug, { tagList: null }))).toEqual([
      'tagList must be a list of strings',
    ]);
  });

  it('lets only the author update or delete, and keeps createdAt', async () => {
    const cat = identity.add('cat');
    const dan = identity.add('dan');
    const article = await articles.create(cat.id, { title: 'Mine', description: 'd', body: 'b', tagList: ['t'] });
    expect(await refusal(articles.update(dan.id, article.slug, { body: 'x' }))).toEqual(['article forbidden']);
    const updated = await articles.update(cat.id, article.slug, { body: 'new' });
    expect(updated).toMatchObject({ body: 'new', tagList: ['t'], createdAt: article.createdAt });
    expect(updated.updatedAt > article.updatedAt).toBe(true);
    expect(await refusal(articles.delete(dan.id, article.slug))).toEqual(['article forbidden']);
  });

  it('counts favorites, filters by tag, author and favoriter, and pages newest first', async () => {
    const eve = identity.add('eve');
    const fay = identity.add('fay');
    const tag = `t${Date.now()}`;
    const a1 = await articles.create(eve.id, { title: 'One', description: 'd', body: 'b', tagList: [tag] });
    const a2 = await articles.create(eve.id, { title: 'Two', description: 'd', body: 'b', tagList: [tag] });
    const fav = await articles.favorite(fay.id, a1.slug);
    expect(fav).toMatchObject({ favorited: true, favoritesCount: 1 });
    expect((await articles.get(a1.slug)).favorited).toBe(false);

    const byTag = await articles.list({ tag, limit: 1 });
    expect(byTag.articlesCount).toBe(2);
    expect(byTag.articles.map((a) => a.slug)).toEqual([a2.slug]);
    expect('body' in (byTag.articles[0] as object)).toBe(false);
    expect((await articles.list({ tag, limit: 1, offset: 1 })).articles.map((a) => a.slug)).toEqual([a1.slug]);
    expect((await articles.list({ favorited: 'fay' })).articles.map((a) => a.slug)).toEqual([a1.slug]);
    expect((await articles.list({ author: 'nobody' })).articlesCount).toBe(0);
    expect(await articles.allTags()).toContain(tag);

    expect((await articles.unfavorite(fay.id, a1.slug)).favoritesCount).toBe(0);
  });

  it('feeds the articles of followed authors only', async () => {
    const gus = identity.add('gus');
    const hal = identity.add('hal');
    expect((await articles.feed(gus.id)).articlesCount).toBe(0);
    const article = await articles.create(hal.id, { title: 'Followed', description: 'd', body: 'b' });
    profiles.follows.add(`${gus.id}>${hal.id}`);
    const feed = await articles.feed(gus.id);
    expect(feed.articles.map((a) => a.slug)).toEqual([article.slug]);
    expect(feed.articles[0]?.author.following).toBe(true);
  });

  it('tells its listeners before an article is deleted', async () => {
    const ivy = identity.add('ivy');
    const article = await articles.create(ivy.id, { title: 'Doomed', description: 'd', body: 'b' });
    const seen: ArticleRef[] = [];
    articles.onArticleDeleted(async (ref) => {
      seen.push(ref);
    });
    await articles.delete(ivy.id, article.slug);
    expect(seen.map((r) => r.slug)).toEqual([article.slug]);
    expect(await refusal(articles.get(article.slug))).toEqual(['article not found']);
  });
});
