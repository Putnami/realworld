import { afterAll, beforeAll, expect, it } from 'bun:test';
import { composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { IdentityService, identityModule } from 'identity';
import type { DomainError } from 'kernel';
import { profilesModule } from 'profiles';
import { CommentService, commentsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let identity: IdentityService;
let articles: ArticleService;
let comments: CommentService;

beforeAll(async () => {
  db = await provision({ sources: [] });
  testApp = await createTestApp({
    plugins: [
      sql({ autoApply: true }),
      composeModules([identityModule(), profilesModule(), articlesModule(), commentsModule()], { name: 'test' }),
    ],
  });
  const container = testApp.app.getActiveContext()!;
  identity = container.get(IdentityService);
  articles = container.get(ArticleService);
  comments = container.get(CommentService);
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

it('adds, lists and deletes comments, the author only', async () => {
  const [author, other] = [await user(), await user()];
  const { slug } = await articles.create(author.id, { title: 'Talk', description: 'd', body: 'b' });
  const first = await comments.add(author.id, slug, { body: 'First' });
  await comments.add(other.id, slug, { body: 'Second' });
  expect((await comments.list(slug)).map((c) => c.body)).toEqual(['Second', 'First']);
  expect((await fail(comments.add(author.id, slug, { body: ' ' })))?.detail).toBe("can't be blank");
  expect((await fail(comments.delete(other.id, slug, first.id)))?.kind).toBe('forbidden');
  expect((await fail(comments.delete(author.id, slug, 99_999)))?.field).toBe('comment');
  await comments.delete(author.id, slug, first.id);
  expect((await comments.list(slug)).length).toBe(1);
});

it('answers not found for an unknown article', async () => {
  expect((await fail(comments.list('no-such-article')))?.field).toBe('article');
});

it('removes the comments of a deleted article', async () => {
  const author = await user();
  const { slug } = await articles.create(author.id, { title: 'Gone', description: 'd', body: 'b' });
  const { id } = await articles.resolve(slug);
  await comments.add(author.id, slug, { body: 'bye' });
  await articles.delete(author.id, slug);
  const { slug: next } = await articles.create(author.id, { title: 'Next', description: 'd', body: 'b' });
  expect((await articles.resolve(next)).id).toBeGreaterThan(id);
  expect(await comments.list(next)).toEqual([]);
});
