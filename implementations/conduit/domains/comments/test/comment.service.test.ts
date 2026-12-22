import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { application } from '@putnami/application';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, sql } from '@putnami/database';
import { ArticleService, articlesModule } from 'articles';
import { identityModule, UserService, userIdOfToken } from 'identity';
import { ProfileService, profilesModule } from 'profiles';
import { CommentService, commentsModule } from '../src';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({
    app: () =>
      application().use(sql()).use(identityModule()).use(profilesModule()).use(articlesModule()).use(commentsModule()),
  });
  users = testApp.app.context.get(UserService);
  profiles = testApp.app.context.get(ProfileService);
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

  it('hides the comments of a blocked user from the blocker only, on every article', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const carol = await newUser('car');
    const { slug } = await articles.create(carol.id, { title: 'Talk', description: 'd', body: 'b' });
    await comments.add(bob.id, slug, 'From Bob');
    await comments.add(carol.id, slug, 'From Carol');
    await profiles.block(alice.id, bob.name);
    const bodies = async (viewer?: string) => (await comments.list(slug, viewer)).map((c) => c.body);
    expect(await bodies(alice.id)).toEqual(['From Carol']);
    for (const viewer of [undefined, bob.id, carol.id]) {
      expect(await bodies(viewer)).toEqual(['From Bob', 'From Carol']);
    }
    await profiles.unblock(alice.id, bob.name);
    expect(await bodies(alice.id)).toEqual(['From Bob', 'From Carol']);
  });

  it('refuses the comment of a blocked user, who can still delete an earlier one', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const { slug } = await articles.create(alice.id, { title: 'Talk', description: 'd', body: 'b' });
    const { id } = await comments.add(bob.id, slug, 'Before');
    await profiles.block(alice.id, bob.name);
    for (const body of ['After', '']) {
      await expect(comments.add(bob.id, slug, body)).rejects.toMatchObject({
        status: 403,
        response: { errors: { article: ['forbidden'] } },
      });
    }
    expect(await comments.list(slug)).toHaveLength(1);
    await comments.delete(bob.id, slug, id);
    expect(await comments.list(slug)).toEqual([]);
  });

  it('exports the comments of a user, also on a blocked author, and drops them with the account', async () => {
    const alice = await newUser('al');
    const bob = await newUser('bob');
    const { slug } = await articles.create(bob.id, { title: 'Talk', description: 'd', body: 'b' });
    const first = await comments.add(alice.id, slug, 'First');
    await comments.add(bob.id, slug, 'From Bob');
    const second = await comments.add(alice.id, slug, 'Second');
    await profiles.block(alice.id, bob.name);
    expect(await comments.exportOf(alice.id)).toEqual(
      [first, second].map(({ author: _, ...comment }) => ({ ...comment, article: slug })),
    );

    await users.delete(alice.id, 'password123');
    expect(await comments.exportOf(alice.id)).toEqual([]);
    expect((await comments.list(slug)).map((c) => c.body)).toEqual(['From Bob']);
    await expect(comments.add(alice.id, slug, 'Late')).rejects.toMatchObject({ status: 401 });
  });
});
