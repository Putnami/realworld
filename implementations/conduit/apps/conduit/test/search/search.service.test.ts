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

const unique = () => crypto.randomUUID().slice(0, 8);

async function newUser(prefix: string) {
  const name = `${prefix}_${unique()}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
  return { name, id: userIdOfToken(token) ?? '' };
}

/** Publishes an article, a millisecond at least after the one before. */
async function publish(authorId: string, title: string, body = 'b'): Promise<string> {
  await Bun.sleep(2);
  return (await articles.create(authorId, { title, description: 'hidden description', body })).slug;
}

async function slugs(query: SearchQuery): Promise<string[]> {
  return (await search.search(query)).articles.map((article) => article.slug);
}

describe('SearchService', () => {
  it('matches each word in the title, the body or the username, ignoring case', async () => {
    const author = await newUser('Writer');
    const word = unique();
    const both = await publish(author.id, `Gardening${word}`, 'About Tomatoes');
    const one = await publish(author.id, `Gardening${word}`, 'About roses');
    expect(await slugs({ q: `gardening${word}` })).toEqual([one, both]);
    expect(await slugs({ q: `  DENING${word}   tomato ` })).toEqual([both]);
    expect(await slugs({ q: `${author.name.toUpperCase()} roses` })).toEqual([one]);
    expect(await slugs({ q: `${author.name} ${word} nowhere` })).toEqual([]);
    expect(await slugs({ q: `${author.name} hidden` })).toEqual([]);
  });

  it('ignores the case of accented letters', async () => {
    const author = await newUser('au');
    const slug = await publish(author.id, 'ÉTÉ indien');
    expect(await slugs({ q: `été ${author.name}` })).toEqual([slug]);
  });

  it('takes %, _ and \\ as ordinary characters', async () => {
    const author = await newUser('au');
    const plain = await publish(author.id, 'Plain 100 axb');
    const special = await publish(author.id, 'Special 100% a_b c\\d');
    expect(await slugs({ q: author.name })).toEqual([special, plain]);
    for (const q of ['100%', 'a_b', 'c\\d', '%']) {
      expect(await slugs({ q: `${author.name} ${q}` })).toEqual([special]);
    }
    expect(await slugs({ q: `${author.name} \0` })).toEqual([]);
  });

  it('orders by favorites plus comments, then the newest first', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const q = author.name;
    const commented = await publish(author.id, 'Commented');
    const mixed = await publish(author.id, 'Mixed');
    const favorited = await publish(author.id, 'Favorited');
    const older = await publish(author.id, 'Older');
    const newer = await publish(author.id, 'Newer');
    for (const body of ['1', '2', '3']) await comments.add(fan.id, commented, body);
    for (const id of [author.id, fan.id]) await articles.favorite(id, mixed);
    for (const body of ['1', '2']) await comments.add(fan.id, mixed, body);
    await articles.favorite(fan.id, favorited);

    expect(await slugs({ q, sort: 'popular' })).toEqual([mixed, commented, favorited, newer, older]);
    expect(await slugs({ q })).toEqual([newer, older, favorited, mixed, commented]);
    expect(await slugs({ q, sort: 'recent' })).toEqual(await slugs({ q }));
    expect(await slugs({ q, sort: 'popular', limit: 2, offset: 1 })).toEqual([commented, favorited]);
  });

  it('counts every match, whatever the page, and sees the articles as the viewer', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    for (let i = 0; i < 21; i++) await publish(author.id, `Number ${i}`);
    const first = await search.search({ q: author.name });
    expect(first.articlesCount).toBe(21);
    expect(first.articles).toHaveLength(20);
    const last = await search.search({ q: author.name, offset: 20 });
    expect(last.articles.map((article) => article.title)).toEqual(['Number 0']);
    expect(await search.search({ q: author.name, offset: 30 })).toEqual({ articles: [], articlesCount: 21 });

    await articles.favorite(fan.id, last.articles[0]?.slug ?? '');
    const seen = await search.search({ q: author.name, sort: 'popular', limit: 1 }, fan.id);
    expect(seen.articles[0]).toMatchObject({ title: 'Number 0', favorited: true, favoritesCount: 1 });
  });

  it('refuses an unknown order', async () => {
    await expect(search.search({ sort: 'oldest' })).rejects.toMatchObject({
      status: 422,
      response: { errors: { sort: ['is invalid'] } },
    });
  });
});
