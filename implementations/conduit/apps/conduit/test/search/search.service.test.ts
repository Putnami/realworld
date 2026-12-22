import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { SearchService } from '../../src/search';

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

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
  return { name, id: userIdOfToken(token) ?? '' };
}

describe('SearchService', () => {
  it('finds each word in the title, the body or the name of the author', async () => {
    const word = `w${crypto.randomUUID().slice(0, 8)}`;
    const ann = await newUser('ann');
    const ben = await newUser('ben');
    const a = await articles.create(ann.id, { title: `Title ${word}`, description: 'd', body: 'b' });
    const b = await articles.create(ben.id, { title: 'Other', description: 'd', body: `x${word.toUpperCase()}x` });
    const slugs = async (q: string) => (await search.articlesMatching({ q })).articles.map((x) => x.slug);
    expect(await slugs(word)).toEqual([b.slug, a.slug]);
    expect(await slugs(`${ann.name} ${word}`)).toEqual([a.slug]);
    expect(await slugs(`${word}%`)).toEqual([]);
  });

  it('sorts by favorites and comments, and pages', async () => {
    const word = `w${crypto.randomUUID().slice(0, 8)}`;
    const ann = await newUser('ann');
    const a = await articles.create(ann.id, { title: `A ${word}`, description: 'd', body: 'b' });
    const b = await articles.create(ann.id, { title: `B ${word}`, description: 'd', body: 'b' });
    await articles.favorite(ann.id, a.slug);
    await comments.add(ann.id, a.slug, 'c');
    await comments.add(ann.id, b.slug, 'c');
    const popular = await search.articlesMatching({ q: word, sort: 'popular' });
    expect(popular.articles.map((x) => x.slug)).toEqual([a.slug, b.slug]);
    const second = await search.articlesMatching({ q: word, limit: 1, offset: 1 });
    expect(second).toMatchObject({ articlesCount: 2, articles: [{ slug: a.slug }] });
    await expect(search.articlesMatching({ sort: 'best' })).rejects.toMatchObject({ status: 422 });
  });
});
