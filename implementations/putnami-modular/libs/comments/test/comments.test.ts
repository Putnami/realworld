import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { ArticleService } from 'articles';
import { database, provision, sql } from '@putnami/database';
import { fieldErrors, IdentityService } from 'identity';
import { CommentService, commentsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

const errorsOf = async (run: () => Promise<unknown>) => {
  try {
    await run();
  } catch (error) {
    return fieldErrors(error);
  }
  throw new Error('expected a domain error');
};

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [commentsModule] });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

it('adds, lists and deletes comments, and drops them with their article', async () => {
  const identity = testApp.app.context.get(IdentityService);
  const articles = testApp.app.context.get(ArticleService);
  const comments = testApp.app.context.get(CommentService);
  await identity.register({ username: 'author', email: 'author@example.com', password: 'password123' });
  await identity.register({ username: 'critic', email: 'critic@example.com', password: 'password123' });
  const author = (await identity.byUsername('author'))!.id;
  const critic = (await identity.byUsername('critic'))!.id;
  const article = await articles.create(author, { title: 'Discuss', description: 'd', body: 'b' });

  const first = await comments.add(critic, article.slug, 'First!');
  expect(first).toMatchObject({ body: 'First!', author: { username: 'critic', following: false } });
  expect(typeof first.id).toBe('number');
  await comments.add(author, article.slug, 'Thanks');
  expect((await comments.list(article.slug)).map((c) => c.body)).toEqual(['Thanks', 'First!']);

  expect(await errorsOf(() => comments.add(critic, article.slug, ' '))).toEqual({ body: ["can't be blank"] });
  expect(await errorsOf(() => comments.delete(author, article.slug, first.id))).toEqual({ comment: ['forbidden'] });
  expect(await errorsOf(() => comments.delete(critic, article.slug, 99_999))).toEqual({ comment: ['not found'] });
  expect(await errorsOf(() => comments.list('no-such-article'))).toEqual({ article: ['not found'] });
  await comments.delete(critic, article.slug, first.id);
  expect(await comments.list(article.slug)).toHaveLength(1);

  await articles.delete(author, article.slug);
  const client = await database();
  const [left] = await client<{ n: number }[]>`SELECT count(*)::int AS n FROM comments`;
  expect(left?.n).toBe(0);
});
