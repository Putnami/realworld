import type { ArticleList, ArticleService } from 'articles';
import type { Repository } from '@putnami/database';
import type { BookmarksTable } from './bookmarks.table';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

const DEFAULT_LIMIT = 20;
const clamp = (value: number | undefined, fallback: number, max: number) =>
  Number.isFinite(value) && (value as number) >= 0 ? Math.min(Math.floor(value as number), max) : fallback;

/** Private bookmarks: not counted, not public, and not part of the article answer. */
export class BookmarkService {
  constructor(
    private readonly articles: ArticleService,
    private readonly bookmarks: Repository<typeof BookmarksTable>,
  ) {
    articles.onDeleted((articleId) => this.forgetArticle(articleId));
  }

  /** Bookmarks an article once; a second call keeps the first date. Throws 404 for an unknown slug. */
  async add(userId: string, slug: string): Promise<Bookmark> {
    const articleId = await this.articles.idOf(slug);
    await this.bookmarks.sql`
      INSERT INTO bookmarks (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    const row = await this.bookmarks.get({ userId, articleId });
    return { slug, createdAt: new Date(row?.createdAt ?? Date.now()).toISOString() };
  }

  /** Removes a bookmark, also when there was none. Throws 404 for an unknown slug. */
  async remove(userId: string, slug: string): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    await this.bookmarks.sql`DELETE FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    const articleId = await this.articles.idOf(slug);
    return this.bookmarks.exists({ userId, articleId });
  }

  /** The user's bookmarked articles, newest bookmark first. */
  async list(userId: string, page: { limit?: number; offset?: number } = {}): Promise<ArticleList> {
    const limit = clamp(page.limit, DEFAULT_LIMIT, 100);
    const offset = clamp(page.offset, 0, Number.MAX_SAFE_INTEGER);
    const rows = await this.bookmarks.sql<{ articleId: string }[]>`
      SELECT article_id FROM bookmarks WHERE user_id = ${userId}
      ORDER BY created_at DESC, article_id LIMIT ${limit} OFFSET ${offset}`;
    const [count] = await this.bookmarks.sql<{ count: number }[]>`
      SELECT count(*)::int AS count FROM bookmarks WHERE user_id = ${userId}`;
    return {
      articles: await this.articles.summariesOf(
        rows.map((row) => row.articleId),
        userId,
      ),
      articlesCount: count?.count ?? 0,
    };
  }

  private async forgetArticle(articleId: string): Promise<void> {
    await this.bookmarks.sql`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
