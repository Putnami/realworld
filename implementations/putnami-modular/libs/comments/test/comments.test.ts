import { afterAll, beforeAll, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService } from 'articles';
import { IdentityService, userIdOfToken } from 'identity';
import type { DomainError } from 'kernel';
import { CommentService, commentsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let comments: CommentService;
let articles: ArticleService;
let identity: IdentityService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app: () => application().use(sql()), modules: [commentsModule] });
  comments = testApp.app.context.get(CommentService);
  articles = testApp.app.context.get(ArticleService);
  identity = testApp.app.context.get(IdentityService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const register = async (username: string) =>
  userIdOfToken(
    (await identity.register({ username, email: `${username}@example.com`, password: 'password123' })).token,
  ) as string;

it('adds, lists and deletes comments; only their author deletes them', async () => {
  const author = await register('author');
  const reader = await register('reader');
  const { slug } = await articles.create(author, { title: 'Commented', description: 'd', body: 'b' });
  const comment = await comments.add(reader, slug, 'Nice');
  expect(comment).toMatchObject({ body: 'Nice', author: { username: 'reader' } });
  expect((await comments.list(slug)).map((c) => c.body)).toEqual(['Nice']);
  expect(((await comments.remove(author, slug, comment.id).catch((e: unknown) => e)) as DomainError).status).toBe(403);
  await comments.remove(reader, slug, comment.id);
  expect(await comments.list(slug)).toEqual([]);
  expect(((await comments.add(reader, slug, ' ').catch((e: unknown) => e)) as DomainError).errors).toEqual({
    body: ["can't be blank"],
  });
});

it('removes the comments of a deleted article', async () => {
  const author = await register('deleter');
  const { slug } = await articles.create(author, { title: 'Doomed', description: 'd', body: 'b' });
  await comments.add(author, slug, 'first');
  await articles.delete(author, slug);
  const conn = await import('@putnami/database').then((m) => m.database());
  const [row] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM comments`;
  expect(row?.n).toBe(0);
});
