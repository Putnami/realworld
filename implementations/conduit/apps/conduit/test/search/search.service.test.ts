import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { type SearchQuery, SearchService } from '../../src/search';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let articles: ArticleService;
let comments: CommentService;
let search: SearchService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  users = testApp.app.context.get(UserService);
  articles = testApp.app.context.get(ArticleService);
  comments = testApp.app.context.get(CommentService);
  search = testApp.app.context.get(SearchService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const unique = (prefix: string) => `${prefix}${crypto.randomUUID().slice(0, 8)}`;

async function newUser(prefix: string) {
  const name = unique(prefix);
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
  return { name, id: userIdOfToken(token) ?? '' };
}

const publish = async (authorId: string, title: string, body = 'b') =>
  (await articles.create(authorId, { title, description: 'described', body })).slug;

const slugs = async (query: SearchQuery) => (await search.search(query)).articles.map((article) => article.slug);

describe('SearchService', () => {
  it('finds each word in the title, the body or the username, in different places, whatever the case', async () => {
    const author = await newUser('Writer');
    const key = unique('k');
    const slug = await publish(author.id, `Sailing ${key}`, 'Across the OCEAN');
    await publish(author.id, `Walking ${key}`, 'Across the land');
    expect(await slugs({ q: `${key.toUpperCase()} sail` })).toEqual([slug]);
    expect(await slugs({ q: `  ocean   ${key} ` })).toEqual([slug]);
    expect(await slugs({ q: `${author.name.toLowerCase()} ocea SAILING` })).toEqual([slug]);
    expect(await slugs({ q: `${key} ocean land` })).toEqual([]);
    expect(await slugs({ q: `${key} described` })).toEqual([]);
    expect(await slugs({ q: author.name.slice(1) })).toHaveLength(2);
  });

  it('ignores the case of accented letters', async () => {
    const author = await newUser('Zoé');
    const slug = await publish(author.id, 'Été', 'Forêt');
    expect(await slugs({ q: `éTÉ FORÊT ${author.name.toUpperCase()}` })).toEqual([slug]);
  });

  it('takes the characters of patterns, quotes and arrays as ordinary ones', async () => {
    const author = await newUser('au');
    const key = unique('k');
    const text = `100%_a\\b "c",{d}'e`;
    const slug = await publish(author.id, `${key} ${text}`);
    await publish(author.id, `${key} plain 100 percent`);
    expect(await slugs({ q: `${key} ${text}` })).toEqual([slug]);
    for (const word of ['%', '_', '\\', '"', ',', '{', "'"]) {
      expect(await slugs({ q: `${key} ${word}` })).toEqual([slug]);
    }
    expect(await slugs({ q: `${key} 1%0` })).toEqual([]);
    expect(await slugs({ q: `${key}\0` })).toEqual([]);
  });

  it('lists every article without a word', async () => {
    const author = await newUser('au');
    const slug = await publish(author.id, 'Newest of all');
    const { articlesCount } = await articles.list({});
    for (const q of [undefined, '', '   ']) {
      const page = await search.search({ q });
      expect(page.articlesCount).toBe(articlesCount);
      expect(page.articles[0]?.slug).toBe(slug);
    }
  });

  it('orders by favorites plus comments, then by date, and pages through it', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const key = unique('k');
    const oldQuiet = await publish(author.id, `${key} old quiet`);
    const commented = await publish(author.id, `${key} commented`);
    const both = await publish(author.id, `${key} both`);
    const favorited = await publish(author.id, `${key} favorited`);
    const newQuiet = await publish(author.id, `${key} new quiet`);
    for (const body of ['1', '2']) await comments.add(fan.id, commented, body);
    await comments.add(fan.id, both, '1');
    for (const id of [author.id, fan.id]) await articles.favorite(id, both);
    for (const id of [author.id, fan.id]) await articles.favorite(id, favorited);

    const recent = [newQuiet, favorited, both, commented, oldQuiet];
    expect(await slugs({ q: key })).toEqual(recent);
    expect(await slugs({ q: key, sort: 'recent' })).toEqual(recent);
    const popular = [both, favorited, commented, newQuiet, oldQuiet];
    expect(await slugs({ q: key, sort: 'popular' })).toEqual(popular);

    const page = await search.search({ q: key, sort: 'popular', limit: 2, offset: 1 }, fan.id);
    expect(page.articlesCount).toBe(5);
    expect(page.articles.map((article) => article.slug)).toEqual([favorited, commented]);
    expect(page.articles[0]).toMatchObject({ favorited: true, favoritesCount: 2 });
  });

  it('puts the newest first also within one millisecond', async () => {
    const author = await newUser('au');
    const newest: string[] = [];
    for (let i = 0; i < 20; i++) newest.unshift(await publish(author.id, `Quick ${i}`));
    expect(await slugs({ q: author.name })).toEqual(newest);
    expect(await slugs({ q: author.name, sort: 'popular' })).toEqual(newest);
    expect((await articles.list({ author: author.name })).articles.map((article) => article.slug)).toEqual(newest);
  });

  it('answers 20 articles by default and counts every match', async () => {
    const author = await newUser('au');
    for (let i = 0; i < 21; i++) await publish(author.id, `Number ${i}`);
    const page = await search.search({ q: author.name });
    expect(page.articles).toHaveLength(20);
    expect(page.articlesCount).toBe(21);
    expect(await slugs({ q: author.name, offset: 20 })).toHaveLength(1);
  });

  it('refuses an unknown sort', async () => {
    for (const sort of ['oldest', 'Popular', '']) {
      await expect(search.search({ sort })).rejects.toMatchObject({
        status: 422,
        response: { errors: { sort: ['is invalid'] } },
      });
    }
  });
});
