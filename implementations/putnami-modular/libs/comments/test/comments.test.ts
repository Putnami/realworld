import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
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
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(composeModules([identityModule, profilesModule, articlesModule, commentsModule])),
  });
  const context = testApp.app.getActiveContext()!;
  identity = context.get(IdentityService);
  articles = context.get(ArticleService);
  comments = context.get(CommentService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const errorOf = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (e: unknown) => e as DomainError,
  );

describe('CommentService', () => {
  it('adds, lists and deletes comments, with their authors', async () => {
    const ada = await identity.register({ username: 'ada', email: 'ada@example.com', password: 'password123' });
    const alan = await identity.register({ username: 'alan', email: 'alan@example.com', password: 'password123' });
    const article = await articles.create(ada.id, { title: 'Notes', description: 'd', body: 'b' });

    const comment = await comments.add(ada.id, article.slug, { body: 'First!' });
    expect(comment.id).toBeNumber();
    expect(comment.author.username).toBe('ada');
    expect((await comments.list(article.slug)).map((c) => c.body)).toEqual(['First!']);

    expect((await errorOf(comments.add(ada.id, article.slug, { body: '' })))?.errors).toEqual({
      body: ["can't be blank"],
    });
    expect((await errorOf(comments.delete(alan.id, article.slug, comment.id)))?.statusCode).toBe(403);
    expect((await errorOf(comments.delete(ada.id, article.slug, 99_999)))?.errors).toEqual({ comment: ['not found'] });
    expect((await errorOf(comments.list('no-such-article')))?.errors).toEqual({ article: ['not found'] });

    await comments.delete(ada.id, article.slug, comment.id);
    expect(await comments.list(article.slug)).toEqual([]);
  });

  it('removes the comments of a deleted article', async () => {
    const grace = await identity.register({ username: 'grace', email: 'grace@example.com', password: 'password123' });
    const article = await articles.create(grace.id, { title: 'Ephemeral', description: 'd', body: 'b' });
    await comments.add(grace.id, article.slug, { body: 'Soon gone' });
    await articles.delete(grace.id, article.slug);

    const again = await articles.create(grace.id, { title: 'Ephemeral', description: 'd', body: 'b' });
    expect(again.slug).toBe(article.slug);
    expect(await comments.list(again.slug)).toEqual([]);
  });
});
