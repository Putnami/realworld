import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { CommentService, commentsModule } from 'comments';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { profilesModule } from 'profiles';
import { SearchService, searchModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let articles: ArticleService;
let comments: CommentService;
let search: SearchService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql())
        .use(identityModule())
        .use(profilesModule())
        .use(articlesModule())
        .use(commentsModule())
        .use(searchModule()),
  });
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

async function publish(authorId: string, title: string, body = 'b', description = 'd'): Promise<string> {
  const { slug } = await articles.create(authorId, { title, description, body });
  // Two articles of the same millisecond have no newest.
  await Bun.sleep(2);
  return slug;
}

async function slugs(query: Parameters<SearchService['search']>[0]): Promise<string[]> {
  const page = await search.search(query);
  if (query.limit === undefined && query.offset === undefined) expect(page.articlesCount).toBe(page.articles.length);
  return page.articles.map((article) => article.slug);
}

describe('SearchService', () => {
  it('matches each word in the title, the body or the username, in any case and inside a word', async () => {
    const author = await newUser('Writer');
    const word = unique();
    const both = await publish(author.id, `Gardening${word}`, 'About ROSES');
    const title = await publish(author.id, `gardening${word}`, 'Nothing else');
    expect(await slugs({ q: `ARDENING${word.toUpperCase()}` })).toEqual([title, both]);
    expect(await slugs({ q: `  roses   gardening${word} ` })).toEqual([both]);
    expect(await slugs({ q: `rose ${author.name.toLowerCase()}` })).toEqual([both]);
    expect(await slugs({ q: author.name.slice(2) })).toEqual([title, both]);
    expect(await slugs({ q: `gardening${word} tulips` })).toEqual([]);
  });

  it('ignores the case of accented letters', async () => {
    const author = await newUser('au');
    const word = unique();
    const slug = await publish(author.id, `ÉTÉ ${word}`);
    expect(await slugs({ q: `été ${word}` })).toEqual([slug]);
  });

  it('does not search the description', async () => {
    const author = await newUser('au');
    const word = unique();
    await publish(author.id, 'Title', 'Body', word);
    expect(await slugs({ q: word })).toEqual([]);
  });

  it('reads the wildcards, quotes and backslashes as ordinary characters', async () => {
    const author = await newUser('au');
    const word = unique();
    const plain = await publish(author.id, `${word} 100 aXb`);
    const special = await publish(author.id, `${word} 100% a_b c\\d {"e",'f'}`);
    expect(await slugs({ q: word })).toEqual([special, plain]);
    for (const q of ['100%', 'a_b', 'c\\d', `{"e",'f'}`]) expect(await slugs({ q: `${word} ${q}` })).toEqual([special]);
    expect(await slugs({ q: `${word}\0` })).toEqual([]);
  });

  it('matches every article without a text', async () => {
    const author = await newUser('au');
    const newest = await publish(author.id, 'Any');
    const all = await articles.list({ limit: 1 });
    for (const q of [undefined, '', '   ']) {
      const page = await search.search({ q, limit: 1 });
      expect(page.articlesCount).toBe(all.articlesCount);
      expect(page.articles.map((article) => article.slug)).toEqual([newest]);
    }
  });

  it('orders by favorites plus comments, then the newest first, and pages through the matches', async () => {
    const author = await newUser('au');
    const fan = await newUser('fan');
    const word = unique();
    const quietOld = await publish(author.id, `${word} 1`);
    const mixed = await publish(author.id, `${word} 2`);
    const favored = await publish(author.id, `${word} 3`);
    const commented = await publish(author.id, `${word} 4`);
    const quietNew = await publish(author.id, `${word} 5`);
    // 3 points from both, 2 from favorites, 2 from comments.
    for (const user of [author, fan]) await articles.favorite(user.id, mixed);
    await comments.add(fan.id, mixed, 'One');
    for (const user of [author, fan]) await articles.favorite(user.id, favored);
    for (const body of ['One', 'Two']) await comments.add(fan.id, commented, body);

    const popular = [mixed, commented, favored, quietNew, quietOld];
    expect(await slugs({ q: word, sort: 'popular' })).toEqual(popular);
    expect(await slugs({ q: word })).toEqual([quietNew, commented, favored, mixed, quietOld]);
    expect(await slugs({ q: word, sort: 'recent' })).toEqual([quietNew, commented, favored, mixed, quietOld]);

    const page = await search.search({ q: word, sort: 'popular', limit: 2, offset: 1 }, fan.id);
    expect(page.articlesCount).toBe(5);
    expect(page.articles.map((article) => article.slug)).toEqual(popular.slice(1, 3));
    expect(page.articles[1]).toMatchObject({ favorited: true, favoritesCount: 2 });
    expect(await slugs({ q: word, offset: 9 })).toEqual([]);
  });

  it('refuses an unknown order', async () => {
    for (const sort of ['oldest', '', 'Popular']) {
      await expect(search.search({ sort })).rejects.toMatchObject({
        status: 422,
        response: { errors: { sort: ['is invalid'] } },
      });
    }
  });
});
