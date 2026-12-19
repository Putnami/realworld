import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { type Application, application } from '@putnami/application';
import { provision, sql } from '@putnami/database';
import { type ArticleDeletedListener, type ArticleRef, ArticleService, type ArticleSummary } from 'articles';
import { conduitError, errorMessages } from 'identity';
import { BookmarkService, bookmarksModule } from '../src';

/** The articles domain, faked: bookmarks only reaches it through ArticleService. */
class FakeArticles {
  readonly refs = new Map<string, ArticleRef>();
  readonly listeners: ArticleDeletedListener[] = [];
  add(slug: string): ArticleRef {
    const ref = { id: crypto.randomUUID(), slug, authorId: crypto.randomUUID() };
    this.refs.set(slug, ref);
    return ref;
  }
  async ref(slug: string) {
    const ref = this.refs.get(slug);
    if (!ref) throw conduitError(404, 'article', 'not found');
    return ref;
  }
  async summaries(ids: readonly string[]) {
    const byId = new Map([...this.refs.values()].map((r) => [r.id, r]));
    return ids.flatMap((id) => {
      const ref = byId.get(id);
      return ref ? [{ slug: ref.slug } as ArticleSummary] : [];
    });
  }
  onArticleDeleted(listener: ArticleDeletedListener) {
    this.listeners.push(listener);
  }
  async delete(slug: string) {
    const ref = await this.ref(slug);
    for (const listener of this.listeners) await listener(ref);
    this.refs.delete(slug);
  }
}

let db: Awaited<ReturnType<typeof provision>>;
let app: Application;
let bookmarks: BookmarkService;
const articles = new FakeArticles();

beforeAll(async () => {
  db = await provision();
  app = application()
    .use(sql())
    .provide(ArticleService, () => articles as unknown as ArticleService)
    .use(bookmarksModule);
  await app.start();
  bookmarks = app.context.get(BookmarkService);
}, 120_000);

afterAll(async () => {
  await app?.stop();
  await db?.cleanup();
});

describe('BookmarkService', () => {
  it('keeps the first bookmark when an article is bookmarked twice', async () => {
    articles.add('twice');
    const user = crypto.randomUUID();
    const first = await bookmarks.add(user, 'twice');
    const second = await bookmarks.add(user, 'twice');
    expect(second).toEqual(first);
    expect(Object.keys(first).sort()).toEqual(['createdAt', 'slug']);
    expect((await bookmarks.list(user)).articlesCount).toBe(1);
  });

  it('lists the newest bookmark first, pages, and keeps each user to their own bookmarks', async () => {
    articles.add('older');
    articles.add('newer');
    const user = crypto.randomUUID();
    await bookmarks.add(user, 'older');
    await Bun.sleep(5);
    await bookmarks.add(user, 'newer');
    expect((await bookmarks.list(user)).articles.map((a) => a.slug)).toEqual(['newer', 'older']);
    expect((await bookmarks.list(user, 1, 1)).articles.map((a) => a.slug)).toEqual(['older']);
    expect((await bookmarks.list(crypto.randomUUID())).articlesCount).toBe(0);
  });

  it('removes a bookmark, also when there is none, and refuses an unknown article', async () => {
    articles.add('gone');
    const user = crypto.randomUUID();
    await bookmarks.add(user, 'gone');
    await bookmarks.remove(user, 'gone');
    await bookmarks.remove(user, 'gone');
    expect(await bookmarks.isBookmarked(user, 'gone')).toBe(false);
    try {
      await bookmarks.add(user, 'missing');
      throw new Error('expected a refusal');
    } catch (error) {
      expect(errorMessages(error)).toEqual(['article not found']);
    }
  });

  it('removes the bookmarks of an article when the article is deleted', async () => {
    articles.add('deleted');
    const user = crypto.randomUUID();
    await bookmarks.add(user, 'deleted');
    await articles.delete('deleted');
    expect((await bookmarks.list(user)).articlesCount).toBe(0);
  });
});
