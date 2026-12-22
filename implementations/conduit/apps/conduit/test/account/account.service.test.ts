import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, repositoryToken } from '@putnami/database';
import { AccountService } from '../../src/account';
import { ArticleService } from '../../src/articles';
import { BlockService } from '../../src/blocks';
import { BookmarkService } from '../../src/bookmarks';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { UsersTable } from '../../src/identity/users.table';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';

const PASSWORD = 'password123';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let accounts: AccountService;
let users: UserService;
let profiles: ProfileService;
let blocks: BlockService;
let articles: ArticleService;
let comments: CommentService;
let bookmarks: BookmarkService;
let notifications: NotificationService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  const { context } = testApp.app;
  accounts = context.get(AccountService);
  users = context.get(UserService);
  profiles = context.get(ProfileService);
  blocks = context.get(BlockService);
  articles = context.get(ArticleService);
  comments = context.get(CommentService);
  bookmarks = context.get(BookmarkService);
  notifications = context.get(NotificationService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

const connection = () => testApp.app.context.get(repositoryToken(UsersTable)).conn();

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: PASSWORD });
  return { name, id: userIdOfToken(token) ?? '' };
}

const draft = (title: string, tagList: string[] = []) => ({ title, description: 'd', body: 'b', tagList });

/** The `table.column` places of the database that hold one of these ids, in any table with a UUID column. */
async function placesOf(ids: readonly string[]): Promise<string[]> {
  const conn = await connection();
  const columns = await conn<{ table: string; column: string }[]>`
    SELECT table_name AS "table", column_name AS "column" FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type = 'uuid' ORDER BY table_name, column_name
  `;
  const found: string[] = [];
  for (const { table, column } of columns) {
    const rows = await conn`SELECT 1 FROM ${conn(table)} WHERE ${conn(column)}::text = ANY(${[...ids]}::text[])`;
    if (rows.length > 0) found.push(`${table}.${column}`);
  }
  return found;
}

/** Two users who did everything to each other, and a third who did the same with both. */
async function busyUsers() {
  const [ada, bob, eve] = [await newUser('ada'), await newUser('bob'), await newUser('eve')];
  const people = [ada, bob, eve];
  const written = new Map<string, { id: string; slug: string }>();
  for (const { id } of people) written.set(id, await articles.ref((await articles.create(id, draft('Post'))).slug));
  for (const me of people) {
    for (const other of people) {
      const slug = written.get(other.id)?.slug ?? '';
      await comments.add(me.id, slug, `${me.name} to ${other.name}`);
      await articles.favorite(me.id, slug);
      await bookmarks.add(me.id, slug);
      if (me !== other) await profiles.follow(me.id, other.name);
    }
  }
  return { ada, bob, eve, articleOf: (user: { id: string }) => written.get(user.id) ?? { id: '', slug: '' } };
}

describe('AccountService', () => {
  it('exports a new account as empty lists', async () => {
    const ada = await newUser('ada');
    expect(await accounts.export(ada.id)).toEqual({
      user: { username: ada.name, email: `${ada.name}@example.com`, bio: null, image: null },
      articles: [],
      comments: [],
      favorites: [],
      bookmarks: [],
      following: [],
      blocks: [],
      notifications: [],
    });
  });

  it('exports everything, oldest first, also what a block hides', async () => {
    const ada = await newUser('ada');
    const bob = await newUser('bob');
    const eve = await newUser('eve');
    const time = expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    const first = await articles.create(ada.id, draft('First', ['z', 'a, "b"', 'm']));
    const second = await articles.create(ada.id, draft('Second'));
    const byBob = await articles.create(bob.id, draft('Bob'));
    const byEve = await articles.create(eve.id, draft('Eve'));
    const comment = await comments.add(ada.id, byEve.slug, 'One');
    await comments.add(ada.id, byBob.slug, 'Two');
    for (const { slug } of [byEve, byBob]) {
      await articles.favorite(ada.id, slug);
      await bookmarks.add(ada.id, slug);
    }
    await profiles.follow(ada.id, eve.name);
    await profiles.follow(ada.id, bob.name);
    await profiles.follow(eve.id, ada.name);
    await notifications.markAllRead(ada.id);
    await articles.favorite(bob.id, first.slug);
    await comments.add(bob.id, second.slug, 'Hi');
    const carl = await newUser('carl');
    await blocks.block(ada.id, carl.name);
    await blocks.block(ada.id, bob.name);

    const data = await accounts.export(ada.id);
    expect(data.articles).toEqual([
      {
        slug: first.slug,
        title: 'First',
        description: 'd',
        body: 'b',
        tagList: ['z', 'a, "b"', 'm'],
        createdAt: first.createdAt,
        updatedAt: first.updatedAt,
      },
      expect.objectContaining({ slug: second.slug, tagList: [] }),
    ]);
    expect(data.comments).toEqual([
      {
        id: comment.id,
        article: byEve.slug,
        body: 'One',
        createdAt: comment.createdAt,
        updatedAt: comment.updatedAt,
      },
      expect.objectContaining({ article: byBob.slug, body: 'Two' }),
    ]);
    expect(data.favorites).toEqual([byEve.slug, byBob.slug]);
    expect(data.bookmarks).toEqual([
      { slug: byEve.slug, createdAt: time },
      { slug: byBob.slug, createdAt: time },
    ]);
    expect(data.following).toEqual([eve.name]);
    expect(data.blocks).toEqual([
      { username: carl.name, createdAt: time },
      { username: bob.name, createdAt: time },
    ]);
    expect(data.notifications).toEqual([
      { type: 'follow', createdAt: time, read: true, actor: eve.name, article: null },
      { type: 'favorite', createdAt: time, read: false, actor: bob.name, article: first.slug },
      { type: 'comment', createdAt: time, read: false, actor: bob.name, article: second.slug },
    ]);
  });

  it('exports lists longer than the 1000 rows a repository finds at once', async () => {
    const ada = await newUser('ada');
    const count = 1005;
    const conn = await connection();
    const prefix = crypto.randomUUID().slice(0, 8);
    await conn`
      INSERT INTO users (id, username, email, password_hash)
      SELECT gen_random_uuid(), ${prefix} || n, ${prefix} || n || '@example.com', 'x'
      FROM generate_series(1, ${count}::int) AS n
    `;
    const pattern = `${prefix}%`;
    await conn`
      INSERT INTO articles (id, slug, title, description, body, author_id, created_at, updated_at)
      SELECT gen_random_uuid(), username, 't', 'd', 'b', ${ada.id}, now(), now() FROM users
      WHERE username LIKE ${pattern}
    `;
    await conn`INSERT INTO article_tags (article_id, tag, position) SELECT id, 't', 0 FROM articles WHERE author_id = ${ada.id}`;
    await conn`INSERT INTO comments (article_id, author_id, body) SELECT id, ${ada.id}, 'c' FROM articles WHERE author_id = ${ada.id}`;
    await conn`INSERT INTO favorites (user_id, article_id) SELECT ${ada.id}, id FROM articles WHERE author_id = ${ada.id}`;
    await conn`
      INSERT INTO bookmarks (user_id, article_id, created_at)
      SELECT ${ada.id}, id, now() FROM articles WHERE author_id = ${ada.id}
    `;
    await conn`INSERT INTO follows (follower_id, followee_id) SELECT ${ada.id}, id FROM users WHERE username LIKE ${pattern}`;
    await conn`INSERT INTO blocks (blocker_id, blocked_id) SELECT ${ada.id}, id FROM users WHERE username LIKE ${pattern}`;
    await conn`
      INSERT INTO notifications (id, user_id, actor_id, type)
      SELECT gen_random_uuid(), ${ada.id}, id, 'follow' FROM users WHERE username LIKE ${pattern}
    `;
    const { user: _, ...lists } = await accounts.export(ada.id);
    for (const [name, list] of Object.entries(lists)) expect([name, list.length]).toEqual([name, count]);
    expect(lists.articles.every((article) => article.tagList.length === 1)).toBe(true);
    expect(new Set(lists.following).size).toBe(count);
    expect(new Set(lists.blocks.map((block) => block.username)).size).toBe(count);
    expect(new Set(lists.notifications.map((notification) => notification.actor)).size).toBe(count);

    await users.delete(ada.id, PASSWORD);
    expect(await placesOf([ada.id])).toEqual([]);
  }, 30_000);
});

describe('deleting an account', () => {
  it('refuses a missing or a wrong password, and changes nothing', async () => {
    const { ada } = await busyUsers();
    const before = await accounts.export(ada.id);
    for (const blank of [undefined, null, '', '  ', 42]) {
      await expect(users.delete(ada.id, blank)).rejects.toMatchObject({
        status: 422,
        response: { errors: { password: ["can't be blank"] } },
      });
    }
    await expect(users.delete(ada.id, 'wrong-one')).rejects.toMatchObject({
      status: 403,
      response: { errors: { password: ['is invalid'] } },
    });
    expect(await accounts.export(ada.id)).toEqual(before);
  });

  it('leaves nothing of the user nor of their articles, and the rest untouched', async () => {
    const { ada, bob, eve, articleOf } = await busyUsers();
    const byAda = articleOf(ada);
    const frank = await newUser('frank');
    await blocks.block(frank.id, ada.name);
    await blocks.block(ada.id, eve.name);
    const before = await accounts.export(bob.id);

    await users.delete(ada.id, PASSWORD);

    expect(await placesOf([ada.id, byAda.id])).toEqual([]);
    expect((await accounts.export(frank.id)).blocks).toEqual([]);
    const after = await accounts.export(bob.id);
    expect(after).toEqual({
      ...before,
      comments: before.comments.filter((comment) => comment.article !== byAda.slug),
      favorites: before.favorites.filter((slug) => slug !== byAda.slug),
      bookmarks: before.bookmarks.filter((bookmark) => bookmark.slug !== byAda.slug),
      following: [eve.name],
      notifications: before.notifications.filter((notification) => notification.actor !== ada.name),
    });
    expect(after.comments).toHaveLength(2);
    expect(after.notifications).toHaveLength(3);
    const { slug } = articleOf(bob);
    expect((await articles.get(slug)).favoritesCount).toBe(2);
    expect((await comments.list(slug)).map((comment) => comment.author.username)).toEqual([bob.name, eve.name]);
  });

  it('frees the username and the email for an account that starts empty', async () => {
    const { ada } = await busyUsers();
    await users.delete(ada.id, PASSWORD);
    const input = { username: ada.name, email: `${ada.name}@example.com`, password: PASSWORD };
    await expect(users.login(input)).rejects.toMatchObject({ status: 401 });
    const id = userIdOfToken((await users.register(input)).token) ?? '';
    expect(id).not.toBe(ada.id);
    const { user, ...lists } = await accounts.export(id);
    expect(user.username).toBe(ada.name);
    expect(Object.values(lists).flat()).toEqual([]);
  });

  it('is not undone by an update that was under way', async () => {
    const ada = await newUser('ada');
    // The update reads the user, then hashes the password while the account is deleted.
    const update = users.update(ada.id, { password: 'another-password' }).catch((error) => error);
    const conn = await connection();
    await conn`DELETE FROM users WHERE id = ${ada.id}`;
    expect(await update).toMatchObject({ status: 401 });
    expect(await users.exists(ada.id)).toBe(false);
  });

  it('keeps everything when a domain fails', async () => {
    const { ada } = await busyUsers();
    const before = await accounts.export(ada.id);
    users.onDelete(async (userId) => {
      if (userId === ada.id) throw new Error('listener failed');
    });
    await expect(users.delete(ada.id, PASSWORD)).rejects.toThrow('listener failed');
    expect(await accounts.export(ada.id)).toEqual(before);
  });
});
