import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createTestApp, type TestApp } from '@putnami/application/testing';
import { provision } from '@putnami/database';
import { ArticleService } from '../../src/articles';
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
  return { name, id: userIdOfToken(token) ?? '' };
}

/** Publishes an article, a millisecond at least after the one before. */
async function publish(authorId: string, title: string, tagList: string[] = []): Promise<string> {
  await Bun.sleep(2);
  return (await articles.create(authorId, { title, description: 'd', body: 'b', tagList })).slug;
}

const titles = (page: { articles: { title: string }[]; articlesCount: number }) => ({
  titles: page.articles.map((article) => article.title),
  count: page.articlesCount,
});

const profileForbidden = { status: 403, response: { errors: { profile: ['forbidden'] } } };
const articleForbidden = { status: 403, response: { errors: { article: ['forbidden'] } } };

describe('BlockService', () => {
  it('keeps the first block, lists the newest first, and unblocks twice without error', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const first = await blocks.block(alice.id, bob.name);
    expect(first).toEqual({ username: bob.name, createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) });
    await Bun.sleep(2);
    const second = await blocks.block(alice.id, carol.name);
    expect(await blocks.block(alice.id, bob.name)).toEqual(first);
    expect(await blocks.list(alice.id)).toEqual({ blocks: [second, first], blocksCount: 2 });
    expect(await blocks.list(bob.id)).toEqual({ blocks: [], blocksCount: 0 });

    for (let i = 0; i < 2; i++) await blocks.unblock(alice.id, bob.name);
    expect(await blocks.list(alice.id)).toEqual({ blocks: [second], blocksCount: 1 });
  });

  it('keeps one block when two requests race', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const [a, b] = await Promise.all([blocks.block(alice.id, bob.name), blocks.block(alice.id, bob.name)]);
    expect(a).toEqual(b);
    expect((await blocks.list(alice.id)).blocksCount).toBe(1);
  });

  it('refuses an unknown user and oneself', async () => {
    const alice = await newUser('alice');
    const unknown = { status: 404, response: { errors: { profile: ['not found'] } } };
    await expect(blocks.block(alice.id, 'nobody-here')).rejects.toMatchObject(unknown);
    await expect(blocks.unblock(alice.id, 'nobody-here')).rejects.toMatchObject(unknown);
    await expect(blocks.block(alice.id, alice.name)).rejects.toMatchObject({
      status: 422,
      response: { errors: { username: ["can't be yourself"] } },
    });
  });
});

describe('a blocked user', () => {
  it('cannot follow, comment or favorite, but still reads, unfavorites, unfollows and deletes comments', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const liked = await publish(alice.id, 'Liked');
    const other = await publish(alice.id, 'Other');
    await articles.favorite(bob.id, liked);
    const comment = await comments.add(bob.id, liked, 'Before');
    await blocks.block(alice.id, bob.name);

    await expect(profiles.follow(bob.id, alice.name)).rejects.toMatchObject(profileForbidden);
    await expect(articles.favorite(bob.id, other)).rejects.toMatchObject(articleForbidden);
    await expect(articles.favorite(bob.id, liked)).rejects.toMatchObject(articleForbidden);
    await expect(comments.add(bob.id, liked, 'Again')).rejects.toMatchObject(articleForbidden);
    await expect(comments.add(bob.id, liked, '')).rejects.toMatchObject(articleForbidden);
    await expect(comments.add(bob.id, 'no-such-article', 'x')).rejects.toMatchObject({ status: 404 });

    expect(await articles.get(liked, bob.id)).toMatchObject({ favorited: true, favoritesCount: 1 });
    expect(titles(await articles.list({ author: alice.name }, bob.id)).count).toBe(2);
    expect((await comments.list(liked, bob.id)).map((c) => c.body)).toEqual(['Before']);
    expect((await profiles.unfollow(bob.id, alice.name)).following).toBe(false);
    expect((await articles.unfavorite(bob.id, liked)).favoritesCount).toBe(0);
    await comments.delete(bob.id, liked, comment.id);
    expect(await comments.list(liked, bob.id)).toEqual([]);
  });

  it('is refused by the blocker only, who may still react to what the user writes', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const byBob = await publish(bob.id, 'By Bob');
    const byCarol = await publish(carol.id, 'By Carol');
    await blocks.block(alice.id, bob.name);
    expect((await profiles.follow(bob.id, carol.name)).following).toBe(true);
    expect((await articles.favorite(bob.id, byCarol)).favorited).toBe(true);
    expect((await articles.favorite(alice.id, byBob)).favorited).toBe(true);
    expect((await articles.get(byBob, alice.id)).title).toBe('By Bob');
    expect((await profiles.profile(bob.name, alice.id)).username).toBe(bob.name);
  });

  it('and the blocker no longer follow each other, also after the unblock', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    await profiles.follow(alice.id, bob.name);
    await profiles.follow(bob.id, alice.name);
    await profiles.follow(carol.id, alice.name);
    await blocks.block(alice.id, bob.name);
    await blocks.unblock(alice.id, bob.name);
    expect(await profiles.followedIds(alice.id)).toEqual([]);
    expect(await profiles.followedIds(bob.id)).toEqual([]);
    expect(await profiles.followedIds(carol.id)).toEqual([alice.id]);
    // As after an unfollow, the notifications of the follows are gone for good.
    expect((await notifications.list(bob.id, {})).notificationsCount).toBe(0);
    expect((await notifications.list(alice.id, {})).notifications.map((n) => n.actor.username)).toEqual([carol.name]);
    expect((await profiles.follow(bob.id, alice.name)).following).toBe(true);
  });

  it('leaves every list of articles of the blocker, and comes back once unblocked', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const tag = `t${crypto.randomUUID().slice(0, 8)}`;
    // Bob's articles sit between Carol's: the pages must stay full without them.
    for (const [author, title] of [
      [carol, 'C1'],
      [bob, 'B1'],
      [carol, 'C2'],
      [bob, 'B2'],
      [carol, 'C3'],
    ] as const) {
      const slug = await publish(author.id, title, [tag]);
      await bookmarks.add(alice.id, slug);
      await articles.favorite(carol.id, slug);
    }
    await profiles.follow(alice.id, carol.name);
    await blocks.block(alice.id, bob.name);
    // Following a blocked user is allowed: the feed leaves their articles out all the same.
    await profiles.follow(alice.id, bob.name);

    const lists: Record<string, (viewer: string, limit?: number, offset?: number) => ReturnType<typeof articles.list>> =
      {
        tag: (viewer, limit, offset) => articles.list({ tag, limit, offset }, viewer),
        favorited: (viewer, limit, offset) => articles.list({ favorited: carol.name, limit, offset }, viewer),
        feed: (viewer, limit, offset) => articles.feed(viewer, { limit, offset }),
        bookmarks: (viewer, limit, offset) => bookmarks.list(viewer, { limit, offset }),
      };
    for (const [name, list] of Object.entries(lists)) {
      expect([name, titles(await list(alice.id))]).toEqual([name, { titles: ['C3', 'C2', 'C1'], count: 3 }]);
      expect([name, titles(await list(alice.id, 2))]).toEqual([name, { titles: ['C3', 'C2'], count: 3 }]);
      expect([name, titles(await list(alice.id, 2, 2))]).toEqual([name, { titles: ['C1'], count: 3 }]);
    }
    expect(titles(await articles.list({ author: bob.name }, alice.id))).toEqual({ titles: [], count: 0 });
    expect(titles(await articles.list({ limit: 3 }, alice.id)).titles).toEqual(['C3', 'C2', 'C1']);

    for (const viewer of [bob.id, carol.id, undefined]) {
      expect(titles(await articles.list({ tag }, viewer)).count).toBe(5);
    }
    await blocks.unblock(alice.id, bob.name);
    expect(titles(await articles.list({ tag }, alice.id))).toEqual({
      titles: ['C3', 'B2', 'C2', 'B1', 'C1'],
      count: 5,
    });
    expect(titles(await bookmarks.list(alice.id, {})).count).toBe(5);
    expect(titles(await articles.feed(alice.id, {})).count).toBe(5);
  });

  it('leaves the search of the blocker in both orders', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const word = crypto.randomUUID().slice(0, 8);
    await publish(carol.id, `C1 ${word}`);
    const popular = await publish(bob.id, `B1 ${word}`);
    await publish(carol.id, `C2 ${word}`);
    await articles.favorite(carol.id, popular);
    await blocks.block(alice.id, bob.name);
    for (const sort of ['recent', 'popular']) {
      const query = { q: word, sort };
      expect(titles(await search.search(query, alice.id))).toEqual({ titles: [`C2 ${word}`, `C1 ${word}`], count: 2 });
      expect(titles(await search.search({ ...query, limit: 1, offset: 1 }, alice.id)).titles).toEqual([`C1 ${word}`]);
      expect(titles(await search.search(query, bob.id)).count).toBe(3);
      expect(titles(await search.search(query)).count).toBe(3);
    }
    expect(titles(await search.search({ q: bob.name }, alice.id))).toEqual({ titles: [], count: 0 });
  });

  it('has comments nobody but the blocker misses, on any article', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const slugs = [await publish(alice.id, 'Hers'), await publish(carol.id, 'Theirs')];
    for (const slug of slugs) {
      await comments.add(bob.id, slug, 'Bob');
      await comments.add(carol.id, slug, 'Carol');
    }
    await blocks.block(alice.id, bob.name);
    for (const slug of slugs) {
      expect((await comments.list(slug, alice.id)).map((c) => c.body)).toEqual(['Carol']);
      for (const viewer of [bob.id, carol.id, undefined]) {
        expect((await comments.list(slug, viewer)).map((c) => c.body)).toEqual(['Bob', 'Carol']);
      }
    }
    await blocks.unblock(alice.id, bob.name);
    expect((await comments.list(slugs[0] as string, alice.id)).map((c) => c.body)).toEqual(['Bob', 'Carol']);
  });

  it('has notifications out of reach of the blocker, back as they were once unblocked', async () => {
    const alice = await newUser('alice');
    const bob = await newUser('bob');
    const carol = await newUser('carol');
    const slug = await publish(alice.id, 'Noticed');
    await comments.add(carol.id, slug, '1');
    await comments.add(bob.id, slug, '2');
    await comments.add(carol.id, slug, '3');
    await articles.favorite(bob.id, slug);
    const [favorite] = (await notifications.list(alice.id, {})).notifications;
    await blocks.block(alice.id, bob.name);

    const page = await notifications.list(alice.id, { limit: 2 });
    expect(page.notifications.map((n) => n.actor.username)).toEqual([carol.name, carol.name]);
    expect(page).toMatchObject({ notificationsCount: 2, unreadCount: 2 });
    expect(await notifications.unreadCount(alice.id)).toBe(2);
    await expect(notifications.markRead(alice.id, favorite?.id ?? '')).rejects.toMatchObject({ status: 404 });
    await notifications.markAllRead(alice.id);
    expect(await notifications.unreadCount(alice.id)).toBe(0);

    await blocks.unblock(alice.id, bob.name);
    expect(await notifications.list(alice.id, {})).toMatchObject({ notificationsCount: 4, unreadCount: 2 });
    expect((await notifications.list(alice.id, { limit: 1 })).notifications).toEqual([favorite] as never);
  });
});
