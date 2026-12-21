import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application, composeModules } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { profilesModule } from 'profiles';
import { CommentService, commentsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let articles: ArticleService;
let comments: CommentService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application()
        .use(sql({ autoApply: true }))
        .use(
          composeModules([identityModule(), profilesModule(), articlesModule(), commentsModule()], { name: 'domains' }),
        ),
  });
  users = testApp.app.context.get(UserService);
  articles = testApp.app.context.get(ArticleService);
  comments = testApp.app.context.get(CommentService);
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

describe('CommentService', () => {
  it('adds, lists and deletes comments, the author only', async () => {
    const author = await newUser('au');
    const other = await newUser('ot');
    const { slug } = await articles.create(author.id, { title: 'Talk', description: 'd', body: 'b' });
    const first = await comments.add(author.id, slug, 'First');
    await comments.add(other.id, slug, 'Second');
    expect(first).toMatchObject({ body: 'First', author: { username: author.name } });
    expect(Number.isInteger(first.id)).toBe(true);
    expect((await comments.list(slug)).map((c) => c.body)).toEqual(['First', 'Second']);
    await expect(comments.delete(other.id, slug, first.id)).rejects.toMatchObject({ status: 403 });
    await comments.delete(author.id, slug, first.id);
    expect((await comments.list(slug)).map((c) => c.body)).toEqual(['Second']);
    await expect(comments.delete(author.id, slug, 99_999)).rejects.toMatchObject({
      response: { errors: { comment: ['not found'] } },
    });
  });

  it('refuses a blank body and an unknown article', async () => {
    const author = await newUser('au');
    const { slug } = await articles.create(author.id, { title: 'Quiet', description: 'd', body: 'b' });
    await expect(comments.add(author.id, slug, ' ')).rejects.toMatchObject({ status: 422 });
    await expect(comments.list('no-such-article')).rejects.toMatchObject({
      status: 404,
      response: { errors: { article: ['not found'] } },
    });
  });

  it('drops the comments of a deleted article', async () => {
    const author = await newUser('au');
    const { slug } = await articles.create(author.id, { title: 'Gone', description: 'd', body: 'b' });
    await comments.add(author.id, slug, 'Soon gone');
    await articles.delete(author.id, slug);
    await expect(comments.list(slug)).rejects.toMatchObject({ status: 404 });
  });
});
