import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { type ArticlePage, ArticleService } from '../../src/articles';
import { BlockService } from '../../src/blocks';
import { BookmarkService } from '../../src/bookmarks';
import { CommentService } from '../../src/comments';
import { UserService, userIdOfToken } from '../../src/identity';
import { app } from '../../src/main';
import { NotificationService } from '../../src/notifications';
import { ProfileService } from '../../src/profiles';
import { SearchService } from '../../src/search';

let db: Awaited<ReturnType<typeof provision>>;
let testApp: TestApp;
let users: UserService;
let blocks: BlockService;
let profiles: ProfileService;
let articles: ArticleService;
let comments: CommentService;
let bookmarks: BookmarkService;
let notifications: NotificationService;
let search: SearchService;

beforeAll(async () => {
  db = await provision();
  testApp = await createTestApp({ app });
  const { context } = testApp.app;
  users = context.get(UserService);
  blocks = context.get(BlockService);
  profiles = context.get(ProfileService);
  articles = context.get(ArticleService);
  comments = context.get(CommentService);
  bookmarks = context.get(BookmarkService);
  notifications = context.get(NotificationService);
  search = context.get(SearchService);
}, 120_000);

afterAll(async () => {
  await testApp?.stop();
  await db?.cleanup();
});

async function newUser(prefix: string) {
  const name = `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  const { token } = await users.register({ username: name, email: `${name}@example.com`, password: 'password123' });
  return { name, token, id: userIdOfToken(token) ?? '' };
}

const trio = async () => ({ alice: await newUser('al'), bob: await newUser('bo'), carol: await newUser('ca') });

const publish = async (authorId: string, title: string, tagList: string[] = []) =>
  (await articles.create(authorId, { title, description: 'd', body: 'b', tagList })).slug;

const slugsOf = ({ articles: items, articlesCount }: ArticlePage) => {
  expect(articlesCount).toBe(items.length);
  return items.map((item) => item.slug);
};

const refusal = (field: string) => ({ status: 403, response: { errors: { [field]: ['forbidden'] } } });

describe('BlockService', () => {
  it('blocks once, lists the newest first, and unblocks, twice without error', async () => {
    const { alice, bob, carol } = await trio();
    const first = await blocks.block(alice.id, bob.name);
    expect(first).toEqual({ username: bob.name, createdAt: expect.stringMatching(/^\d{4}-.*Z$/) });
    const second = await blocks.block(alice.id, carol.name);
    expect(await blocks.block(alice.id, bob.name)).toEqual(first);
    expect(await blocks.list(alice.id)).toEqual({ blocks: [second, first], blocksCount: 2 });
    expect(await blocks.list(bob.id)).toEqual({ blocks: [], blocksCount: 0 });
    await blocks.unblock(alice.id, bob.name);
    await blocks.unblock(alice.id, bob.name);
    expect(await blocks.list(alice.id)).toEqual({ blocks: [second], blocksCount: 1 });
  });

  it('keeps one block of simultaneous ones', async () => {
    const { alice, bob } = await trio();
    const made = await Promise.all([1, 2, 3].map(() => blocks.block(alice.id, bob.name)));
    expect(new Set(made.map((block) => block.createdAt)).size).toBe(1);
    expect((await blocks.list(alice.id)).blocksCount).toBe(1);
  });

  it('refuses an unknown user and oneself', async () => {
    const { alice } = await trio();
    await expect(blocks.block(alice.id, 'nobody-here')).rejects.toMatchObject({ status: 404 });
    await expect(blocks.unblock(alice.id, 'nobody-here')).rejects.toMatchObject({ status: 404 });
    await expect(blocks.block(alice.id, alice.name)).rejects.toMatchObject({
      status: 422,
      response: { errors: { username: ["can't be yourself"] } },
    });
  });
});

describe('a blocked user', () => {
  it('cannot follow, comment or favorite, until unblocked', async () => {
    const { alice, bob, carol } = await trio();
    const slug = await publish(alice.id, 'Hers');
    await blocks.block(alice.id, bob.name);
    await expect(profiles.follow(bob.id, alice.name)).rejects.toMatchObject(refusal('profile'));
    await expect(comments.add(bob.id, slug, 'Hi')).rejects.toMatchObject(refusal('article'));
    await expect(articles.favorite(bob.id, slug)).rejects.toMatchObject(refusal('article'));
    expect((await notifications.list(alice.id, {})).notificationsCount).toBe(0);

    // The others can, and so can the one who blocked.
    await profiles.follow(carol.id, alice.name);
    await articles.favorite(carol.id, slug);
    await articles.favorite(alice.id, await publish(bob.id, 'His'));
    expect((await profiles.follow(alice.id, bob.name)).following).toBe(true);

    await blocks.unblock(alice.id, bob.name);
    expect((await profiles.follow(bob.id, alice.name)).following).toBe(true);
    await comments.add(bob.id, slug, 'Hi');
    expect((await articles.favorite(bob.id, slug)).favorited).toBe(true);
  });

  it('still reads, unfavorites, unfollows and deletes their comments', async () => {
    const { alice, bob } = await trio();
    const slug = await publish(alice.id, 'Hers');
    const comment = await comments.add(bob.id, slug, 'Before');
    await articles.favorite(bob.id, slug);
    await blocks.block(alice.id, bob.name);
    expect(await articles.get(slug, bob.id)).toMatchObject({ favorited: true, favoritesCount: 1 });
    expect(slugsOf(await articles.list({ author: alice.name }, bob.id))).toEqual([slug]);
    expect((await comments.list(slug, bob.id)).map((c) => c.id)).toEqual([comment.id]);
    expect((await articles.unfavorite(bob.id, slug)).favorited).toBe(false);
    expect((await profiles.unfollow(bob.id, alice.name)).following).toBe(false);
    await comments.delete(bob.id, slug, comment.id);
    expect(await comments.list(slug, bob.id)).toEqual([]);
  });
});

describe('the follows of a blocked user', () => {
  it('end both ways with their notifications, and do not come back', async () => {
    const { alice, bob, carol } = await trio();
    await profiles.follow(alice.id, bob.name);
    await profiles.follow(bob.id, alice.name);
    await profiles.follow(carol.id, alice.name);
    await blocks.block(alice.id, bob.name);
    for (const again of [false, true]) {
      if (again) await blocks.unblock(alice.id, bob.name);
      expect(await profiles.followedIds(alice.id)).toEqual([]);
      expect(await profiles.followedIds(bob.id)).toEqual([]);
      expect((await notifications.list(alice.id, {})).notifications.map((n) => n.actor.username)).toEqual([carol.name]);
      expect((await notifications.list(bob.id, {})).notificationsCount).toBe(0);
    }
  });

  it('do not outlive a block made at the same time', async () => {
    const { alice } = await trio();
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        const bob = await newUser('bo');
        await Promise.allSettled([profiles.follow(bob.id, alice.name), blocks.block(alice.id, bob.name)]);
        expect(await blocks.hasBlocked(alice.id, bob.id)).toBe(true);
        expect(await profiles.followedIds(bob.id)).toEqual([]);
      }),
    );
  });
});

describe('what a blocked user writes', () => {
  it('leaves every list of articles of the one who blocked, and only those', async () => {
    const { alice, bob, carol } = await trio();
    const tag = `t${crypto.randomUUID().slice(0, 8)}`;
    const his = await publish(bob.id, `${tag} his`, [tag]);
    const other = await publish(carol.id, `${tag} other`, [tag]);
    for (const slug of [his, other]) {
      await articles.favorite(carol.id, slug);
      await bookmarks.add(alice.id, slug);
    }
    await blocks.block(alice.id, bob.name);
    // Following him again fills her feed no more than the other lists.
    for (const { name } of [bob, carol]) await profiles.follow(alice.id, name);

    const lists = (viewer: string) => [
      articles.list({ tag }, viewer),
      articles.list({ favorited: carol.name }, viewer),
      search.search({ q: tag }, viewer),
      search.search({ q: tag, sort: 'popular' }, viewer),
    ];
    const hers = () => [...lists(alice.id), articles.feed(alice.id, {}), bookmarks.list(alice.id, {})];
    for (const list of hers()) expect(slugsOf(await list)).toEqual([other]);
    expect(slugsOf(await articles.list({ author: bob.name }, alice.id))).toEqual([]);
    const all = await articles.list({ limit: 100 }, alice.id);
    expect(all.articles.map((article) => article.slug)).not.toContain(his);
    expect(all.articlesCount).toBe((await articles.list({})).articlesCount - 1);
    for (const viewer of [bob.id, carol.id]) {
      for (const list of lists(viewer)) expect(slugsOf(await list)).toEqual([other, his]);
    }

    // The profile and the address of an article still open.
    expect((await profiles.profile(bob.name, alice.id)).username).toBe(bob.name);
    expect((await articles.get(his, alice.id)).slug).toBe(his);

    await blocks.unblock(alice.id, bob.name);
    for (const list of hers()) expect(slugsOf(await list)).toEqual([other, his]);
  });

  it('leaves full pages behind', async () => {
    const { alice, bob, carol } = await trio();
    const tag = `t${crypto.randomUUID().slice(0, 8)}`;
    const kept: string[] = [];
    for (let i = 0; i < 3; i++) {
      kept.unshift(await publish(carol.id, `${tag} kept ${i}`, [tag]));
      await publish(bob.id, `${tag} hidden ${i}`, [tag]);
    }
    for (const { slug } of (await articles.list({ tag })).articles.reverse()) await bookmarks.add(alice.id, slug);
    await blocks.block(alice.id, bob.name);
    const window = { limit: 2, offset: 1 };
    for (const list of [
      articles.list({ tag, ...window }, alice.id),
      search.search({ q: tag, ...window }, alice.id),
      search.search({ q: tag, sort: 'popular', ...window }, alice.id),
      bookmarks.list(alice.id, window),
    ]) {
      const page = await list;
      expect(page.articles.map((article) => article.slug)).toEqual(kept.slice(1));
      expect(page.articlesCount).toBe(3);
    }
  });

  it('leaves the comments of every article for the one who blocked, until unblocked', async () => {
    const { alice, bob, carol } = await trio();
    const bodies = async (slug: string, viewer?: string) => (await comments.list(slug, viewer)).map((c) => c.body);
    for (const author of [alice, bob, carol]) {
      const slug = await publish(author.id, 'Discussed');
      await comments.add(bob.id, slug, 'His');
      await comments.add(carol.id, slug, 'Other');
      await blocks.block(alice.id, bob.name);
      expect(await bodies(slug, alice.id)).toEqual(['Other']);
      for (const viewer of [bob.id, carol.id, undefined]) expect(await bodies(slug, viewer)).toEqual(['His', 'Other']);
      await blocks.unblock(alice.id, bob.name);
      expect(await bodies(slug, alice.id)).toEqual(['His', 'Other']);
    }
  });
});

describe('the notifications of a blocked user', () => {
  it('leave the list and its counts, and come back as they were', async () => {
    const { alice, bob, carol } = await trio();
    const slug = await publish(alice.id, 'Hers');
    await articles.favorite(carol.id, slug);
    await articles.favorite(bob.id, slug);
    await comments.add(bob.id, slug, 'His');
    const before = await notifications.list(alice.id, {});
    const [his] = before.notifications;
    await blocks.block(alice.id, bob.name);

    const page = await notifications.list(alice.id, { limit: 1 });
    expect(page).toMatchObject({ notificationsCount: 1, unreadCount: 1 });
    expect(page.notifications.map((n) => n.actor.username)).toEqual([carol.name]);
    expect(await notifications.unreadCount(alice.id)).toBe(1);
    await expect(notifications.markRead(alice.id, his?.id ?? '')).rejects.toMatchObject({ status: 404 });
    await notifications.markAllRead(alice.id);
    expect(await notifications.unreadCount(alice.id)).toBe(0);

    await blocks.unblock(alice.id, bob.name);
    const after = await notifications.list(alice.id, {});
    expect(after).toMatchObject({ notificationsCount: 3, unreadCount: 2 });
    expect(after.notifications.map((n) => n.id)).toEqual(before.notifications.map((n) => n.id));
  });
});

describe('the block endpoints', () => {
  const call = async (method: string, path: string, token?: string) => {
    const headers: Record<string, string> = token ? { Authorization: `Token ${token}` } : {};
    const response = await testApp.fetch(`/api${path}`, { method, headers });
    return { status: response.status, json: response.status === 204 ? null : await response.json() };
  };

  it('answer the block, the list and an empty 204', async () => {
    const { alice, bob } = await trio();
    const path = `/profiles/${bob.name}/block`;
    const blocked = await call('POST', path, alice.token);
    const block = { username: bob.name, createdAt: expect.any(String) };
    expect(blocked).toEqual({ status: 200, json: { block } });
    expect(await call('GET', '/user/blocks', alice.token)).toEqual({
      status: 200,
      json: { blocks: [blocked.json.block], blocksCount: 1 },
    });
    expect(await call('DELETE', path, alice.token)).toEqual({ status: 204, json: null });
    expect(await call('DELETE', path, alice.token)).toEqual({ status: 204, json: null });
  });

  it('refuse a missing token', async () => {
    const { bob } = await trio();
    expect((await call('POST', `/profiles/${bob.name}/block`)).status).toBe(401);
    expect((await call('DELETE', `/profiles/${bob.name}/block`)).status).toBe(401);
    expect((await call('GET', '/user/blocks')).status).toBe(401);
  });
});
