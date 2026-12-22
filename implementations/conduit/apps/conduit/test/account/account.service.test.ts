import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { database, provision } from '@putnami/database';
import { AccountService } from '../../src/account';
import { ArticleService } from '../../src/articles';
import { BlockService } from '../../src/blocks';
import { BookmarkService } from '../../src/bookmarks';
import { CommentService } from '../../src/comments';
import { SESSION_COOKIE, UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';

const PASSWORD = 'password123';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let account: AccountService;
let blocks: BlockService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;
let bookmarks: BookmarkService;
let notifications: NotificationService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  const { context } = testApp.app;
  users = context.get(UserService);
  account = context.get(AccountService);
  blocks = context.get(BlockService);
  profiles = context.get(ProfileService);
  articles = context.get(ArticleService);
  comments = context.get(CommentService);
  bookmarks = context.get(BookmarkService);
  notifications = context.get(NotificationService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: PASSWORD });
  return { name, token, id: userIdOfToken(token) ?? '' };
}

const trio = async () => ({ alice: await newUser('al'), bob: await newUser('bo'), carol: await newUser('ca') });

const publish = async (authorId: string, title: string, tagList: string[] = []) =>
  (await articles.create(authorId, { title, description: 'd', body: `Body of ${title}`, tagList })).slug;

/** The number of rows of each table that name a user, or an article or a comment that no longer exists. */
async function traces(userId: string): Promise<Record<string, number>> {
  const conn = await database();
  const [row] = await conn<[Record<string, number>]>`
    SELECT
      (SELECT count(*)::int FROM users WHERE id = ${userId}) AS users,
      (SELECT count(*)::int FROM articles WHERE author_id = ${userId}) AS articles,
      (SELECT count(*)::int FROM article_tags WHERE article_id NOT IN (SELECT id FROM articles)) AS tags,
      (SELECT count(*)::int FROM favorites
        WHERE user_id = ${userId} OR article_id NOT IN (SELECT id FROM articles)) AS favorites,
      (SELECT count(*)::int FROM comments
        WHERE author_id = ${userId} OR article_id NOT IN (SELECT id FROM articles)) AS comments,
      (SELECT count(*)::int FROM bookmarks
        WHERE user_id = ${userId} OR article_id NOT IN (SELECT id FROM articles)) AS bookmarks,
      (SELECT count(*)::int FROM follows WHERE follower_id = ${userId} OR followee_id = ${userId}) AS follows,
      (SELECT count(*)::int FROM blocks WHERE blocker_id = ${userId} OR blocked_id = ${userId}) AS blocks,
      (SELECT count(*)::int FROM notifications
        WHERE user_id = ${userId} OR actor_id = ${userId}
          OR (article_id IS NOT NULL AND article_id NOT IN (SELECT id FROM articles))
          OR (comment_id IS NOT NULL AND comment_id NOT IN (SELECT id FROM comments))) AS notifications
  `;
  return { ...row };
}

const NO_TRACE = {
  users: 0,
  articles: 0,
  tags: 0,
  favorites: 0,
  comments: 0,
  bookmarks: 0,
  follows: 0,
  blocks: 0,
  notifications: 0,
};

async function call(method: string, path: string, token?: string, body?: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Token ${token}`;
  const response = await testApp.fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, json: response.status === 204 ? null : await response.json() };
}

describe('the export', () => {
  it('holds everything the user has, oldest first, also what a block hides', async () => {
    const { alice, bob, carol } = await trio();
    await users.update(alice.id, { bio: 'Hi', image: 'https://x.test/a.png' });
    const first = await publish(alice.id, 'First', ['z', 'a']);
    const second = await publish(alice.id, 'Second');
    const his = await publish(bob.id, 'His');
    const hers = await publish(carol.id, 'Hers');
    const one = await comments.add(alice.id, his, 'One');
    const two = await comments.add(alice.id, first, 'Two');
    for (const slug of [hers, his]) await articles.favorite(alice.id, slug);
    const marks = [await bookmarks.add(alice.id, his), await bookmarks.add(alice.id, first)];
    await profiles.follow(bob.id, alice.name);
    await articles.favorite(carol.id, second);
    await comments.add(bob.id, first, 'His');
    await notifications.markAllRead(alice.id);
    await articles.favorite(bob.id, first);
    const put = [await blocks.block(alice.id, bob.name), await blocks.block(alice.id, carol.name)];
    for (const { name } of [carol, bob]) await profiles.follow(alice.id, name);

    const date = expect.stringMatching(/^\d{4}-.*Z$/);
    const article = { description: 'd', createdAt: date, updatedAt: date };
    const written = { createdAt: date, updatedAt: date };
    expect(await call('GET', '/user/export', alice.token)).toEqual({
      status: 200,
      json: {
        export: {
          user: { username: alice.name, email: `${alice.name}@example.com`, bio: 'Hi', image: 'https://x.test/a.png' },
          articles: [
            { ...article, slug: first, title: 'First', body: 'Body of First', tagList: ['z', 'a'] },
            { ...article, slug: second, title: 'Second', body: 'Body of Second', tagList: [] },
          ],
          comments: [
            { ...written, id: one.id, article: his, body: 'One' },
            { ...written, id: two.id, article: first, body: 'Two' },
          ],
          favorites: [hers, his],
          bookmarks: marks,
          following: [carol.name, bob.name],
          blocks: put,
          // The follow of bob ended with the block, and its notification with it.
          notifications: [
            { type: 'favorite', createdAt: date, read: true, actor: carol.name, article: second },
            { type: 'comment', createdAt: date, read: true, actor: bob.name, article: first },
            { type: 'favorite', createdAt: date, read: false, actor: bob.name, article: first },
          ],
        },
      },
    });
  });

  it('names no article in the notification of a follow', async () => {
    const { alice, bob } = await trio();
    await profiles.follow(bob.id, alice.name);
    expect((await account.export(alice.id))?.notifications).toEqual([
      { type: 'follow', createdAt: expect.any(String), read: false, actor: bob.name, article: null },
    ]);
  });

  it('is empty for a new user, and refuses a missing token', async () => {
    const { alice } = await trio();
    expect(await account.export(alice.id)).toEqual({
      user: { username: alice.name, email: `${alice.name}@example.com`, bio: null, image: null },
      articles: [],
      comments: [],
      favorites: [],
      bookmarks: [],
      following: [],
      blocks: [],
      notifications: [],
    });
    expect((await call('GET', '/user/export')).status).toBe(401);
  });

  it('is complete, however long the lists are', async () => {
    const { alice } = await trio();
    const conn = await database();
    // More rows than a `find` of a repository answers.
    const COUNT = 1100;
    const prefix = `many_${crypto.randomUUID().slice(0, 8)}`;
    const others = await conn<{ id: string }[]>`
      INSERT INTO users (id, username, email, password_hash)
      SELECT gen_random_uuid(), ${prefix} || n, ${prefix} || n || '@example.com', '-' FROM generate_series(1, ${COUNT}::int) AS n
      RETURNING id
    `;
    const ids = others.map((row) => row.id);
    const written = await conn<{ id: string }[]>`
      INSERT INTO articles (id, slug, title, description, body, author_id, created_at, updated_at)
      SELECT gen_random_uuid(), ${prefix} || n, 't', 'd', 'b', ${alice.id}::uuid, now(), now()
      FROM generate_series(1, ${COUNT}::int) AS n RETURNING id
    `;
    const slugIds = written.map((row) => row.id);
    await conn`INSERT INTO comments (article_id, author_id, body) SELECT id, ${alice.id}::uuid, 'c' FROM unnest(${slugIds}::uuid[]) AS id`;
    await conn`INSERT INTO favorites (user_id, article_id) SELECT ${alice.id}::uuid, id FROM unnest(${slugIds}::uuid[]) AS id`;
    await conn`INSERT INTO bookmarks (user_id, article_id, created_at) SELECT ${alice.id}::uuid, id, now() FROM unnest(${slugIds}::uuid[]) AS id`;
    await conn`INSERT INTO follows (follower_id, followee_id) SELECT ${alice.id}::uuid, id FROM unnest(${ids}::uuid[]) AS id`;
    await conn`INSERT INTO blocks (blocker_id, blocked_id) SELECT ${alice.id}::uuid, id FROM unnest(${ids}::uuid[]) AS id`;
    await conn`
      INSERT INTO notifications (id, user_id, actor_id, type, created_at)
      SELECT gen_random_uuid(), ${alice.id}::uuid, id, 'follow', now() FROM unnest(${ids}::uuid[]) AS id
    `;
    const { user, ...lists } = (await account.export(alice.id)) ?? {};
    expect(user?.username).toBe(alice.name);
    expect(Object.values(lists).map((list) => list.length)).toEqual(Array(7).fill(COUNT));

    await users.delete(alice.id, PASSWORD);
    expect(await traces(alice.id)).toEqual(NO_TRACE);
    await conn`DELETE FROM users WHERE id = ANY(${ids}::uuid[])`;
  }, 30_000);
});

describe('the deletion', () => {
  it('leaves nothing of the user, and the rest untouched', async () => {
    const { alice, bob, carol } = await trio();
    const hers = await publish(alice.id, 'Hers', ['gone']);
    const his = await publish(bob.id, 'His', ['kept']);
    for (const fan of [alice, bob, carol]) {
      for (const slug of [hers, his]) {
        await articles.favorite(fan.id, slug);
        await comments.add(fan.id, slug, `From ${fan.name}`);
        await bookmarks.add(fan.id, slug);
      }
    }
    await profiles.follow(alice.id, bob.name);
    await profiles.follow(bob.id, alice.name);
    await profiles.follow(carol.id, bob.name);
    const dave = await newUser('da');
    await blocks.block(alice.id, dave.name);
    await blocks.block(dave.id, alice.name);
    await blocks.block(dave.id, carol.name);

    await users.delete(alice.id, PASSWORD);

    expect(await traces(alice.id)).toEqual(NO_TRACE);
    expect(await users.byId(alice.id)).toBeUndefined();
    await expect(articles.get(hers)).rejects.toMatchObject({ status: 404 });
    expect(await articles.allTags()).not.toContain('gone');
    expect(await articles.get(his)).toMatchObject({ favoritesCount: 2, tagList: ['kept'] });
    expect((await comments.list(his)).map((c) => c.author.username)).toEqual([bob.name, carol.name]);
    expect(await account.export(bob.id)).toMatchObject({
      favorites: [his],
      bookmarks: [{ slug: his }],
      following: [],
      notifications: [
        { type: 'favorite', actor: carol.name },
        { type: 'comment', actor: carol.name },
        { type: 'follow', actor: carol.name },
      ],
    });
    expect(await account.export(carol.id)).toMatchObject({
      comments: [{ article: his }],
      favorites: [his],
      following: [bob.name],
    });
    expect((await blocks.list(dave.id)).blocks.map((block) => block.username)).toEqual([carol.name]);
  });

  it('asks for the right password', async () => {
    const { alice } = await trio();
    const remove = (body?: unknown) => call('DELETE', '/user', alice.token, body);
    const blank = { status: 422, json: { errors: { password: ["can't be blank"] } } };
    for (const body of [undefined, {}, { user: {} }, { user: { password: '' } }, { user: { password: null } }]) {
      expect(await remove(body)).toEqual(blank);
    }
    expect(await remove({ user: { password: 'wrong-one' } })).toEqual({
      status: 403,
      json: { errors: { password: ['is invalid'] } },
    });
    expect((await call('DELETE', '/user', undefined, { user: { password: PASSWORD } })).status).toBe(401);
    expect((await call('GET', '/user', alice.token)).status).toBe(200);
    expect(await remove({ user: { password: PASSWORD } })).toEqual({ status: 204, json: null });
  });

  it('ends the tokens, also for the account registered again', async () => {
    const { alice, bob } = await trio();
    const slug = await publish(bob.id, 'His');
    await publish(alice.id, 'Hers');
    await articles.favorite(alice.id, slug);
    await users.delete(alice.id, PASSWORD);

    const refused = { status: 401, json: { errors: { token: ['is missing'] } } };
    const draft = { article: { title: 'Ghost', description: 'd', body: 'b' } };
    const attempts: [string, string, unknown?][] = [
      ['GET', '/user'],
      ['PUT', '/user', { user: { bio: 'Back' } }],
      ['DELETE', '/user', { user: { password: PASSWORD } }],
      ['GET', '/user/export'],
      ['GET', '/user/bookmarks'],
      ['GET', '/user/blocks'],
      ['GET', '/user/notifications'],
      ['GET', '/articles/feed'],
      ['POST', '/articles', draft],
      ['POST', `/articles/${slug}/favorite`],
      ['POST', `/articles/${slug}/bookmark`],
      ['POST', `/articles/${slug}/comments`, { comment: { body: 'Boo' } }],
      ['POST', `/profiles/${bob.name}/follow`],
      ['POST', `/profiles/${bob.name}/block`],
    ];
    for (const [method, path, body] of attempts) expect(await call(method, path, alice.token, body)).toEqual(refused);
    const signedOut = await call('GET', `/articles/${slug}`);
    expect(signedOut.json.article).toMatchObject({ favorited: false, favoritesCount: 0 });
    expect(await call('GET', `/articles/${slug}`, alice.token)).toEqual(signedOut);

    const again = await users.register({
      username: alice.name,
      email: `${alice.name}@example.com`,
      password: PASSWORD,
    });
    const data = await account.export(userIdOfToken(again.token) ?? '');
    expect(data).toMatchObject({ articles: [], comments: [], favorites: [], bookmarks: [], following: [] });
    expect(data).toMatchObject({ user: { bio: null, image: null }, blocks: [], notifications: [] });
    expect(await call('GET', '/user', alice.token)).toEqual(refused);
  });

  it('leaves nothing of what is written at the same time', async () => {
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        const { alice, bob } = await trio();
        const hers = await publish(alice.id, 'Hers');
        const his = await publish(bob.id, 'His');
        const [deleted] = await Promise.allSettled([
          users.delete(alice.id, PASSWORD),
          // The deletion first checks the password: these writes are spread over that time and beyond.
          ...Array.from({ length: 40 }, async (_, i) => {
            await Bun.sleep(i * 5);
            await Promise.allSettled([
              publish(alice.id, 'Late'),
              articles.update(alice.id, hers, { title: `Late ${i}`, tagList: [`late${i}`] }),
              users.update(alice.id, { bio: `Late ${i}` }),
              comments.add(alice.id, his, 'Late'),
              comments.add(bob.id, hers, 'Late'),
              articles.favorite(alice.id, his),
              articles.favorite(bob.id, hers),
              bookmarks.add(alice.id, his),
              bookmarks.add(bob.id, hers),
              profiles.follow(bob.id, alice.name),
              profiles.follow(alice.id, bob.name),
            ]);
          }),
        ]);
        expect(deleted).toMatchObject({ status: 'fulfilled' });
        expect(await traces(alice.id)).toEqual(NO_TRACE);
        expect(await users.byId(bob.id)).toBeDefined();
      }),
    );
  }, 60_000);

  it('refuses each write about a user who is gone', async () => {
    const { alice, bob } = await trio();
    const slug = await publish(bob.id, 'His');
    await users.delete(alice.id, PASSWORD);
    // The requests that were past the sign-in when the account went away.
    for (const write of [
      () => publish(alice.id, 'Late'),
      () => users.update(alice.id, { bio: 'Late' }),
      () => users.delete(alice.id, PASSWORD),
      () => comments.add(alice.id, slug, 'Late'),
      () => articles.favorite(alice.id, slug),
      () => bookmarks.add(alice.id, slug),
      () => profiles.follow(alice.id, bob.name),
      () => blocks.block(alice.id, bob.name),
    ]) {
      await expect(write()).rejects.toMatchObject({ status: 401 });
    }
    expect(await traces(alice.id)).toEqual(NO_TRACE);
  });

  it('lets users with everything in common leave at the same time', async () => {
    const friends = await Promise.all([1, 2, 3, 4].map(() => newUser('fr')));
    const slugs = await Promise.all(friends.map(({ id }) => publish(id, 'Shared')));
    for (const { id } of friends) {
      for (const { name } of friends) await profiles.follow(id, name);
      for (const slug of slugs) {
        await articles.favorite(id, slug);
        await comments.add(id, slug, 'Hi');
        await bookmarks.add(id, slug);
      }
    }
    await Promise.all(friends.map(({ id }) => users.delete(id, PASSWORD)));
    for (const { id } of friends) expect(await traces(id)).toEqual(NO_TRACE);
  });
});

describe('the settings page', () => {
  const settings = (token: string, init: RequestInit = {}) =>
    testApp.fetch('/settings', { redirect: 'manual', headers: { Cookie: `${SESSION_COOKIE}=${token}` }, ...init });

  it('offers the export and the deletion', async () => {
    const { alice } = await trio();
    const html = await (await settings(alice.token)).text();
    expect(html).toContain('data-testid="export-data"');
    expect(html).toContain('download="conduit-export.json"');
    expect(html).toContain('data-testid="delete-password"');
    expect(html).toContain('data-testid="delete-account"');
  });

  it('sends the session of a deleted account to the login page, as signed out', async () => {
    const { alice } = await trio();
    await users.delete(alice.id, PASSWORD);
    for (const path of ['/settings', '/bookmarks', '/notifications', '/editor']) {
      const response = await testApp.fetch(path, {
        redirect: 'manual',
        headers: { Cookie: `${SESSION_COOKIE}=${alice.token}` },
      });
      expect(response.headers.get('location')).toBe('/login');
    }
    const home = await testApp.fetch('/', { headers: { Cookie: `${SESSION_COOKIE}=${alice.token}` } });
    expect(await home.text()).toContain('href="/login"');
  });
});
