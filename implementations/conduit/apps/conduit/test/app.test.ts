import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision, useTxConnection } from '@putnami/database';
import { userIdOfToken } from 'identity';
import { app } from '../src/main';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function api(path: string, init: { method?: string; token?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init.token) headers['Authorization'] = `Token ${init.token}`;
  const response = await testApp.fetch(`/api${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  return { status: response.status, json: response.status === 204 ? null : await response.json() };
}

describe('the API', () => {
  it('answers the RealWorld error format for a missing token', async () => {
    expect(await api('/user')).toEqual({ status: 401, json: { errors: { token: ['is missing'] } } });
  });

  it('registers, publishes and lists an article', async () => {
    const name = `app_${crypto.randomUUID().slice(0, 8)}`;
    const registered = await api('/users', {
      method: 'POST',
      body: { user: { username: name, email: `${name}@example.com`, password: 'password123' } },
    });
    expect(registered.status).toBe(201);
    const token = registered.json.user.token as string;
    const created = await api('/articles', {
      method: 'POST',
      token,
      body: { article: { title: 'From the app test', description: 'd', body: 'b', tagList: ['apptest'] } },
    });
    expect(created.status).toBe(201);
    const listed = await api(`/articles?author=${name}`);
    expect(listed.json.articlesCount).toBe(1);
    expect(listed.json.articles[0].body).toBeUndefined();
  });

  it('answers a refused query in the RealWorld error format', async () => {
    const { json } = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'johndoe@example.com', password: 'password123' } },
    });
    expect(await api('/user/notifications?limit=abc&offset=1.5', { token: json.user.token })).toEqual({
      status: 400,
      json: { errors: { limit: ['must be of type number'], offset: ['must be an integer'] } },
    });
  });
});

describe('the article search', () => {
  it('answers the list items of GET /api/articles, signed in or not', async () => {
    const { status, json } = await api('/search/articles?q=WELCOME%20johndoe');
    expect(status).toBe(200);
    expect(json.articlesCount).toBe(1);
    expect(json).toEqual((await api('/articles?tag=welcome')).json);
    expect((await api('/search/articles?q=%25')).json).toEqual({ articles: [], articlesCount: 0 });
  });

  it('refuses an unknown order', async () => {
    for (const sort of ['oldest', '']) {
      expect(await api(`/search/articles?sort=${sort}`)).toEqual({
        status: 422,
        json: { errors: { sort: ['is invalid'] } },
      });
    }
  });
});

describe('the blocks', () => {
  it('blocks, lists and unblocks a user', async () => {
    const { json } = await api('/users/login', {
      method: 'POST',
      body: { user: { email: 'johndoe@example.com', password: 'password123' } },
    });
    const token = json.user.token as string;
    for (const [method, path] of [
      ['POST', '/profiles/janedoe/block'],
      ['DELETE', '/profiles/janedoe/block'],
      ['GET', '/user/blocks'],
    ] as const) {
      expect((await api(path, { method })).status).toBe(401);
    }
    const blocked = await api('/profiles/janedoe/block', { method: 'POST', token });
    expect(blocked).toEqual({
      status: 200,
      json: { block: { username: 'janedoe', createdAt: expect.any(String) } },
    });
    expect(await api('/user/blocks', { token })).toEqual({
      status: 200,
      json: { blocks: [blocked.json.block], blocksCount: 1 },
    });
    expect(await api('/articles?author=janedoe', { token })).toEqual({
      status: 200,
      json: { articles: [], articlesCount: 0 },
    });
    for (let i = 0; i < 2; i++) {
      expect((await api('/profiles/janedoe/block', { method: 'DELETE', token })).status).toBe(204);
    }
    expect((await api('/user/blocks', { token })).json).toEqual({ blocks: [], blocksCount: 0 });
  });
});

describe('the pages', () => {
  it('shows the search text and order again, and an unknown order as the default one', async () => {
    const popular = await (await testApp.fetch('/search?q=welcome&sort=popular')).text();
    expect(popular).toContain('value="welcome"');
    expect(popular).toContain('Welcome to Conduit');
    expect(popular).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-popular"/);
    const unknown = await testApp.fetch('/search?q=no-such-text&sort=oldest');
    expect(unknown.status).toBe(200);
    const html = await unknown.text();
    expect(html).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-recent"/);
    expect(html).toContain('No articles found.');
  });

  it('renders the home page with the seeded articles and tags', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('class="tag-pill tag-default"');
  });

  it('signs in through the form and keeps the token in an httpOnly cookie', async () => {
    const response = await testApp.submitForm('/login', { email: 'johndoe@example.com', password: 'password123' });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });

  it('answers a wrong password with the form and its error', async () => {
    const response = await testApp.submitForm('/login', { email: 'johndoe@example.com', password: 'wrong-one' });
    expect(response.status).toBe(422);
    expect(await response.text()).toContain('credentials invalid');
  });

  it.each(['/editor', '/notifications'])('sends a signed-out visitor of %s to the login page', async (path) => {
    const response = await testApp.fetch(path, { redirect: 'manual' });
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.headers.get('location')).toBe('/login');
  });
});

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const user = { username: name, email: `${name}@example.com`, password: 'password123' };
  const { status, json } = await api('/users', { method: 'POST', body: { user } });
  expect(status).toBe(201);
  const token = json.user.token as string;
  return { ...user, token, id: userIdOfToken(token) ?? '' };
}

type TestUser = Awaited<ReturnType<typeof newUser>>;

async function act(user: TestUser, path: string, body?: unknown) {
  const { status, json } = await api(path, { method: 'POST', token: user.token, body });
  expect([200, 201]).toContain(status);
  return json;
}

async function newArticle(author: TestUser, title: string, tagList: string[] = []) {
  const { article } = await act(author, '/articles', { article: { title, description: 'd', body: 'b', tagList } });
  return article.slug as string;
}

const exportOf = async (user: TestUser) => (await api('/user/export', { token: user.token })).json.export;

const deleteAccount = (user: TestUser, password: unknown = user.password) =>
  api('/user', { method: 'DELETE', token: user.token, body: { user: { password } } });

/** How many rows name these ids, in every UUID column of the database: a new table is checked too. */
async function rowsNaming(ids: string[]) {
  const conn = await useTxConnection(undefined, 'read');
  const columns = await conn<{ tableName: string; columnName: string }[]>`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type = 'uuid'
  `;
  const found: Record<string, number> = {};
  for (const { tableName, columnName } of columns) {
    const [row] = await conn<{ count: number }[]>`
      SELECT count(*)::int AS count FROM ${conn(tableName)} WHERE ${conn(columnName)} = ANY(${ids}::uuid[])
    `;
    if (row?.count) found[`${tableName}.${columnName}`] = row.count;
  }
  return found;
}

describe('the export', () => {
  it('requires a user', async () => {
    expect(await api('/user/export')).toEqual({ status: 401, json: { errors: { token: ['is missing'] } } });
  });

  it('is empty for a new account', async () => {
    const { username, email, token } = await newUser('new');
    expect(await api('/user/export', { token })).toEqual({
      status: 200,
      json: {
        export: {
          user: { username, email, bio: null, image: null },
          articles: [],
          comments: [],
          favorites: [],
          bookmarks: [],
          following: [],
          blocks: [],
          notifications: [],
        },
      },
    });
  });

  it('lists everything of the user, the oldest first, with what a block hides', async () => {
    const [alice, bob, carol] = [await newUser('al'), await newUser('bob'), await newUser('car')];
    const first = await newArticle(alice, 'First', ['zeta', 'alpha']);
    const second = await newArticle(alice, 'Second');
    const [bobs, carols] = [await newArticle(bob, 'Bobs'), await newArticle(carol, 'Carols')];
    const comments: { id: number }[] = [];
    for (const slug of [bobs, first]) {
      comments.push((await act(alice, `/articles/${slug}/comments`, { comment: { body: `On ${slug}` } })).comment);
    }
    for (const slug of [carols, bobs]) await act(alice, `/articles/${slug}/favorite`);
    for (const slug of [bobs, carols]) await act(alice, `/articles/${slug}/bookmark`);
    const dave = await newUser('dave');
    for (const user of [dave, carol]) await act(alice, `/profiles/${user.username}/follow`);
    await act(bob, `/articles/${second}/favorite`);
    await act(carol, `/profiles/${alice.username}/follow`);
    const [newest] = (await api('/user/notifications', { token: alice.token })).json.notifications;
    await act(alice, `/user/notifications/${newest.id}/read`);
    for (const user of [bob, dave]) await act(alice, `/profiles/${user.username}/block`);

    const data = await exportOf(alice);
    const at = expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    const article = { description: 'd', body: 'b', createdAt: at, updatedAt: at };
    const [onBobs, onFirst] = comments;
    expect(data).toEqual({
      user: { username: alice.username, email: alice.email, bio: null, image: null },
      articles: [
        { ...article, slug: first, title: 'First', tagList: ['zeta', 'alpha'] },
        { ...article, slug: second, title: 'Second', tagList: [] },
      ],
      comments: [
        { id: onBobs?.id, article: bobs, body: `On ${bobs}`, createdAt: at, updatedAt: at },
        { id: onFirst?.id, article: first, body: `On ${first}`, createdAt: at, updatedAt: at },
      ],
      favorites: [carols, bobs],
      bookmarks: [
        { slug: bobs, createdAt: at },
        { slug: carols, createdAt: at },
      ],
      // The follow of Dave ended with the block.
      following: [carol.username],
      blocks: [
        { username: bob.username, createdAt: at },
        { username: dave.username, createdAt: at },
      ],
      notifications: [
        { type: 'favorite', createdAt: at, read: false, actor: bob.username, article: second },
        { type: 'follow', createdAt: at, read: true, actor: carol.username, article: null },
      ],
    });
  });

  it('has every item of a list longer than a repository lists', async () => {
    const [alice, bob] = [await newUser('al'), await newUser('bob')];
    const conn = await useTxConnection(undefined, 'write');
    const mark = crypto.randomUUID().slice(0, 8);
    const count = 1001;
    await conn`
      INSERT INTO articles (id, slug, title, description, body, author_id, created_at, updated_at)
      SELECT gen_random_uuid(), ${mark} || '-' || n, 't', 'd', 'b', ${alice.id}::uuid, now() + n * interval '1 ms', now()
      FROM generate_series(1, ${count}::int) n
    `;
    await conn`
      INSERT INTO article_tags (article_id, tag, position) SELECT id, ${mark}, 0 FROM articles WHERE author_id = ${alice.id}
    `;
    await conn`
      INSERT INTO favorites (user_id, article_id, created_at)
      SELECT author_id, id, created_at FROM articles WHERE author_id = ${alice.id}
    `;
    await conn`
      INSERT INTO bookmarks (user_id, article_id, created_at)
      SELECT author_id, id, created_at FROM articles WHERE author_id = ${alice.id}
    `;
    await conn`
      INSERT INTO comments (article_id, author_id, body)
      SELECT id, author_id, slug FROM articles WHERE author_id = ${alice.id} ORDER BY created_at
    `;
    await conn`
      INSERT INTO notifications (id, user_id, actor_id, type, article_id, created_at)
      SELECT gen_random_uuid(), author_id, ${bob.id}::uuid, 'favorite', id, created_at
      FROM articles WHERE author_id = ${alice.id}
    `;
    await conn`
      INSERT INTO users (id, username, email, password_hash)
      SELECT gen_random_uuid(), ${mark} || '-' || n, ${mark} || '-' || n || '@example.com', '-'
      FROM generate_series(1, ${count}::int) n
    `;
    await conn`
      INSERT INTO follows (follower_id, followee_id) SELECT ${alice.id}::uuid, id FROM users WHERE username LIKE ${`${mark}-%`}
    `;
    await conn`
      INSERT INTO blocks (blocker_id, blocked_id) SELECT ${alice.id}::uuid, id FROM users WHERE username LIKE ${`${mark}-%`}
    `;

    const data = await exportOf(alice);
    const slugs = Array.from({ length: count }, (_, i) => `${mark}-${i + 1}`);
    expect(data.articles.map((a: { slug: string }) => a.slug)).toEqual(slugs);
    expect(data.articles.every((a: { tagList: string[] }) => a.tagList[0] === mark)).toBe(true);
    expect(data.favorites).toEqual(slugs);
    expect(data.bookmarks.map((b: { slug: string }) => b.slug)).toEqual(slugs);
    expect(data.comments.map((c: { article: string }) => c.article)).toEqual(slugs);
    expect(data.notifications.map((n: { article: string }) => n.article)).toEqual(slugs);
    expect(new Set(data.following)).toEqual(new Set(slugs));
    expect(new Set(data.blocks.map((b: { username: string }) => b.username))).toEqual(new Set(slugs));

    expect((await deleteAccount(alice)).status).toBe(204);
    expect(await rowsNaming([alice.id])).toEqual({});
  });
});

describe('the deletion of an account', () => {
  it('requires a user and their password', async () => {
    const alice = await newUser('al');
    expect((await api('/user', { method: 'DELETE', body: { user: { password: alice.password } } })).status).toBe(401);
    const blank = { status: 422, json: { errors: { password: ["can't be blank"] } } };
    expect(await api('/user', { method: 'DELETE', token: alice.token })).toEqual(blank);
    expect(await deleteAccount(alice, '')).toEqual(blank);
    expect(await deleteAccount(alice, 'password124')).toEqual({
      status: 403,
      json: { errors: { password: ['is invalid'] } },
    });
    expect((await api('/user', { token: alice.token })).status).toBe(200);
  });

  it('leaves nothing of the user, and the data of the others as it was', async () => {
    const [alice, bob, carol] = [await newUser('al'), await newUser('bob'), await newUser('car')];
    const [alices, bobs, carols] = [
      await newArticle(alice, 'Alices', ['gone']),
      await newArticle(bob, 'Bobs', ['kept']),
      await newArticle(carol, 'Carols'),
    ];
    // What Bob and Carol do with each other, exported before Alice acts.
    await act(carol, `/profiles/${bob.username}/follow`);
    await act(carol, `/articles/${bobs}/comments`, { comment: { body: 'Kept' } });
    await act(carol, `/articles/${bobs}/bookmark`);
    await act(bob, `/articles/${carols}/favorite`);
    const before = [await exportOf(bob), await exportOf(carol)];

    for (const [actor, slugs] of [
      [alice, [alices, bobs, carols]],
      [bob, [alices]],
      [carol, [alices]],
    ] as const) {
      for (const slug of slugs) {
        await act(actor, `/articles/${slug}/favorite`);
        await act(actor, `/articles/${slug}/bookmark`);
        await act(actor, `/articles/${slug}/comments`, { comment: { body: 'Gone' } });
      }
    }
    await act(alice, `/profiles/${bob.username}/follow`);
    await act(bob, `/profiles/${alice.username}/follow`);
    await act(alice, `/profiles/${carol.username}/block`);
    await act(carol, `/profiles/${alice.username}/block`);
    const conn = await useTxConnection(undefined, 'read');
    const [article] = await conn<{ id: string }[]>`SELECT id FROM articles WHERE slug = ${alices}`;
    const ids = [alice.id, article?.id ?? ''];
    expect(Object.keys(await rowsNaming(ids)).sort()).toEqual([
      'article_tags.article_id',
      'articles.author_id',
      'articles.id',
      'blocks.blocked_id',
      'blocks.blocker_id',
      'bookmarks.article_id',
      'bookmarks.user_id',
      'comments.article_id',
      'comments.author_id',
      'favorites.article_id',
      'favorites.user_id',
      'follows.followee_id',
      'follows.follower_id',
      'notifications.actor_id',
      'notifications.article_id',
      'notifications.user_id',
      'users.id',
    ]);

    expect(await deleteAccount(alice)).toEqual({ status: 204, json: null });
    expect(await rowsNaming(ids)).toEqual({});
    expect([await exportOf(bob), await exportOf(carol)]).toEqual(before);
    expect((await api(`/articles/${alices}`)).status).toBe(404);
    expect((await api(`/profiles/${alice.username}`)).status).toBe(404);
  });

  it('signs its tokens out, and lets the names be registered again by an empty account', async () => {
    const [alice, bob] = [await newUser('al'), await newUser('bob')];
    const slug = await newArticle(bob, 'Bobs');
    expect((await deleteAccount(alice)).status).toBe(204);

    const { token } = alice;
    const article = { title: 'Ghost', description: 'd', body: 'b' };
    for (const [method, path, body] of [
      ['GET', '/user'],
      ['PUT', '/user', { user: { bio: 'Back' } }],
      ['DELETE', '/user', { user: { password: alice.password } }],
      ['GET', '/user/export'],
      ['GET', '/user/bookmarks'],
      ['GET', '/user/blocks'],
      ['GET', '/user/notifications'],
      ['POST', '/user/notifications/read'],
      ['GET', '/articles/feed'],
      ['POST', '/articles', { article }],
      ['POST', `/articles/${slug}/favorite`],
      ['POST', `/articles/${slug}/bookmark`],
      ['POST', `/articles/${slug}/comments`, { comment: { body: 'Ghost' } }],
      ['POST', `/profiles/${bob.username}/follow`],
      ['POST', `/profiles/${bob.username}/block`],
    ] as const) {
      expect([path, await api(path, { method, token, body })]).toEqual([
        path,
        { status: 401, json: { errors: { token: ['is missing'] } } },
      ]);
    }
    for (const path of [`/articles/${slug}`, `/articles?author=${bob.username}`, `/profiles/${bob.username}`]) {
      expect(await api(path, { token })).toEqual(await api(path));
    }
    const cookie = { headers: { Cookie: `session=${token}` }, redirect: 'manual' } as const;
    expect(await (await testApp.fetch('/', cookie)).text()).toContain('Sign in');
    for (const path of ['/settings', '/editor', '/bookmarks', '/notifications']) {
      expect((await testApp.fetch(path, cookie)).headers.get('location')).toBe('/login');
    }
    expect(await rowsNaming([alice.id])).toEqual({});

    const { username, email, password } = alice;
    const again = await api('/users', {
      method: 'POST',
      body: { user: { username, email, password: `${password}4` } },
    });
    expect(again.status).toBe(201);
    expect((await api('/user', { token })).status).toBe(401);
    expect((await api('/user/export', { token: again.json.user.token })).json.export).toEqual({
      user: { username, email, bio: null, image: null },
      articles: [],
      comments: [],
      favorites: [],
      bookmarks: [],
      following: [],
      blocks: [],
      notifications: [],
    });
  });

  it('leaves nothing behind when it meets the last writes of the user, or another deletion', async () => {
    for (let i = 0; i < 5; i++) {
      const [alice, bob] = [await newUser('al'), await newUser('bob')];
      const [alices, bobs] = [await newArticle(alice, 'Alices'), await newArticle(bob, 'Bobs')];
      const post = (user: TestUser, path: string, body?: unknown) =>
        api(path, { method: 'POST', token: user.token, body });
      const comment = { comment: { body: 'Late' } };
      const answers = await Promise.all([
        post(alice, `/articles/${bobs}/favorite`),
        post(alice, `/articles/${bobs}/bookmark`),
        post(bob, `/articles/${alices}/comments`, comment),
        deleteAccount(alice),
        i % 2 === 0 ? deleteAccount(bob) : post(bob, `/profiles/${alice.username}/follow`),
        post(alice, '/articles', { article: { title: 'Late', description: 'd', body: 'b' } }),
        post(alice, `/articles/${bobs}/comments`, comment),
        post(bob, `/profiles/${alice.username}/block`),
        api('/user', { method: 'PUT', token: alice.token, body: { user: { bio: 'Late' } } }),
        api(`/articles/${alices}`, { method: 'PUT', token: alice.token, body: { article: { body: 'Late' } } }),
      ]);
      expect(answers.filter(({ status }) => status >= 500)).toEqual([]);
      expect(answers[3]?.status).toBe(204);
      expect(await rowsNaming([alice.id, ...(i % 2 === 0 ? [bob.id] : [])])).toEqual({});
    }
  });
});
