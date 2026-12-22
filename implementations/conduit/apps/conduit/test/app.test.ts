import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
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

  it('searches the articles, signed in or not, in the shape of the article list', async () => {
    const listed = await api('/articles?limit=100');
    expect(await api('/search/articles?limit=100')).toEqual(listed);
    expect(await api('/search/articles?q=%20&sort=recent&limit=100')).toEqual(listed);
    const found = await api('/search/articles?q=JANEDOE+notes&sort=popular&limit=1&offset=0');
    expect(found.json.articles.map((a: { title: string }) => a.title)).toEqual(['Notes from Jane']);
    expect(found.json.articlesCount).toBe(1);
  });

  it('refuses an unknown order', async () => {
    const refused = { status: 422, json: { errors: { sort: ['is invalid'] } } };
    expect(await api('/search/articles?sort=oldest')).toEqual(refused);
    expect(await api('/search/articles?sort=')).toEqual(refused);
  });

  it('serves the notifications, and marks them as read', async () => {
    const register = async (prefix: string) => {
      const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
      const body = { user: { username: name, email: `${name}@example.com`, password: 'password123' } };
      return { name, token: (await api('/users', { method: 'POST', body })).json.user.token as string };
    };
    const reader = await register('rd');
    const fan = await register('fan');
    await api(`/profiles/${reader.name}/follow`, { method: 'POST', token: fan.token });
    const listed = await api('/user/notifications', { token: reader.token });
    expect(listed).toMatchObject({ status: 200, json: { notificationsCount: 1, unreadCount: 1 } });
    const [notification] = listed.json.notifications;
    expect(await api(`/user/notifications/${notification.id}/read`, { method: 'POST', token: reader.token })).toEqual({
      status: 200,
      json: { notification: { ...notification, read: true } },
    });
    expect(await api(`/user/notifications/${notification.id}/read`, { method: 'POST', token: fan.token })).toEqual({
      status: 404,
      json: { errors: { notification: ['not found'] } },
    });
    expect(await api('/user/notifications/read', { method: 'POST', token: reader.token })).toEqual({
      status: 200,
      json: { unreadCount: 0 },
    });
    for (const [method, path] of [
      ['GET', '/user/notifications'],
      ['POST', '/user/notifications/read'],
      ['POST', `/user/notifications/${notification.id}/read`],
    ] as const) {
      expect((await api(path, { method })).status).toBe(401);
    }
  });

  it('blocks, lists the blocks and unblocks', async () => {
    const register = async (prefix: string) => {
      const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
      const body = { user: { username: name, email: `${name}@example.com`, password: 'password123' } };
      return { name, token: (await api('/users', { method: 'POST', body })).json.user.token as string };
    };
    const alice = await register('alice');
    const bob = await register('bob');
    const path = `/profiles/${bob.name}/block`;
    const blocked = await api(path, { method: 'POST', token: alice.token });
    expect(blocked).toEqual({
      status: 200,
      json: { block: { username: bob.name, createdAt: expect.any(String) } },
    });
    expect(await api(path, { method: 'POST', token: alice.token })).toEqual(blocked);
    expect(await api('/user/blocks', { token: alice.token })).toEqual({
      status: 200,
      json: { blocks: [blocked.json.block], blocksCount: 1 },
    });
    expect(await api(`/profiles/${alice.name}/follow`, { method: 'POST', token: bob.token })).toEqual({
      status: 403,
      json: { errors: { profile: ['forbidden'] } },
    });
    expect(await api(`/profiles/${alice.name}/block`, { method: 'POST', token: alice.token })).toEqual({
      status: 422,
      json: { errors: { username: ["can't be yourself"] } },
    });
    for (let i = 0; i < 2; i++) {
      expect(await api(path, { method: 'DELETE', token: alice.token })).toEqual({ status: 204, json: null });
    }
    for (const method of ['POST', 'DELETE']) {
      expect((await api('/profiles/nobody-here/block', { method, token: alice.token })).status).toBe(404);
      expect((await api(path, { method })).status).toBe(401);
    }
    expect((await api('/user/blocks')).status).toBe(401);
  });

  it('exports and deletes an account, whose token then signs nobody in', async () => {
    const name = `gone_${crypto.randomUUID().slice(0, 8)}`;
    const user = { username: name, email: `${name}@example.com`, password: 'password123' };
    const { token } = (await api('/users', { method: 'POST', body: { user } })).json.user;
    const exported = await api('/user/export', { token });
    expect(exported.status).toBe(200);
    expect(Object.keys(exported.json)).toEqual(['export']);
    expect(Object.keys(exported.json.export).sort()).toEqual([
      'articles',
      'blocks',
      'bookmarks',
      'comments',
      'favorites',
      'following',
      'notifications',
      'user',
    ]);
    expect(exported.json.export.user).toEqual({ username: name, email: user.email, bio: null, image: null });

    const remove = (body?: unknown) => api('/user', { method: 'DELETE', token, body });
    const blank = { status: 422, json: { errors: { password: ["can't be blank"] } } };
    expect(await remove()).toEqual(blank);
    expect(await remove({ user: {} })).toEqual(blank);
    expect(await remove({ user: { password: 'wrong-one' } })).toEqual({
      status: 403,
      json: { errors: { password: ['is invalid'] } },
    });
    expect(await remove({ user: { password: user.password } })).toEqual({ status: 204, json: null });

    const refused = { status: 401, json: { errors: { token: ['is missing'] } } };
    const article = { title: 'Ghost', description: 'd', body: 'b' };
    for (const [method, path, body] of [
      ['GET', '/user'],
      ['PUT', '/user', { user: { bio: 'Back' } }],
      ['DELETE', '/user', { user: { password: user.password } }],
      ['GET', '/user/export'],
      ['GET', '/user/bookmarks'],
      ['GET', '/articles/feed'],
      ['POST', '/articles', { article }],
      ['POST', '/profiles/johndoe/follow'],
    ] as const) {
      expect(await api(path, { method, token, body })).toEqual(refused);
    }
    expect(await api('/articles', { token })).toEqual(await api('/articles'));
    expect(await api('/profiles/johndoe', { token })).toEqual(await api('/profiles/johndoe'));
    expect((await api(`/profiles/${name}`)).status).toBe(404);
    const headers = { Cookie: `session=${token}` };
    expect(await (await testApp.fetch('/', { headers })).text()).toContain('Sign in');
    const settings = await testApp.fetch('/settings', { headers, redirect: 'manual' });
    expect(settings.headers.get('location')).toBe('/login');
  });

  it('requires a user to export and to delete an account', async () => {
    expect((await api('/user/export')).status).toBe(401);
    expect((await api('/user', { method: 'DELETE', body: { user: { password: 'password123' } } })).status).toBe(401);
  });

  it('answers the RealWorld error format for a malformed query', async () => {
    expect(await api('/articles?limit=abc')).toEqual({
      status: 400,
      json: { errors: { limit: ['must be of type number'] } },
    });
  });
});

describe('the pages', () => {
  it('renders the home page with the seeded articles and tags', async () => {
    const html = await (await testApp.fetch('/')).text();
    expect(html).toContain('Global Feed');
    expect(html).toContain('Welcome to Conduit');
    expect(html).toContain('class="tag-pill tag-default"');
  });

  it('renders a search with its text, its order and its links', async () => {
    const html = await (await testApp.fetch('/search?q=conduit+%22johndoe&sort=popular')).text();
    expect(html).toContain('value="conduit &quot;johndoe"');
    expect(html).toContain('No articles found.');
    expect(html).toContain('href="/search?q=conduit+%22johndoe&amp;sort=recent"');
    expect(html).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-popular"/);
    const all = await (await testApp.fetch('/search')).text();
    expect(all).toContain('Welcome to Conduit');
    expect(all).toMatch(/<a[^>]*class="nav-link active"[^>]*data-testid="sort-recent"/);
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

  it('sends a signed-out visitor of the editor to the login page', async () => {
    const response = await testApp.fetch('/editor', { redirect: 'manual' });
    expect(response.status).toBeGreaterThanOrEqual(300);
    expect(response.headers.get('location')).toBe('/login');
  });

  it('shows no block button to a signed-out visitor', async () => {
    const html = await (await testApp.fetch('/profile/johndoe')).text();
    expect(html).toContain('johndoe');
    expect(html).not.toContain('block-button');
  });

  it('sends a signed-out visitor of the notifications to the login page', async () => {
    const response = await testApp.fetch('/notifications', { redirect: 'manual' });
    expect(response.headers.get('location')).toBe('/login');
    const marked = await testApp.submitForm('/notifications', { intent: 'markAllRead' });
    expect(marked.headers.get('location')).toBe('/login');
  });

  it('deletes the account from the settings with the right password only', async () => {
    const name = `leaver_${crypto.randomUUID().slice(0, 8)}`;
    const user = { username: name, email: `${name}@example.com`, password: 'password123' };
    const { token } = (await api('/users', { method: 'POST', body: { user } })).json.user;
    const headers = { Cookie: `session=${token}` };
    const submit = (deletePassword: string) =>
      testApp.submitForm('/settings', { intent: 'delete', deletePassword }, { headers });
    const wrong = await submit('wrong-one');
    expect(wrong.status).toBe(422);
    expect(await wrong.text()).toContain('password is invalid');
    expect(await (await submit('')).text()).toContain('password can&#x27;t be blank');
    const done = await submit(user.password);
    expect(done.status).toBe(303);
    expect(done.headers.get('location')).toBe('/');
    expect(done.headers.getSetCookie().some((cookie) => /^session=;.*Max-Age=0/.test(cookie))).toBe(true);
    expect((await api(`/profiles/${name}`)).status).toBe(404);
  });
});
