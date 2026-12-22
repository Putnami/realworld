import type { Repository } from '@putnami/database';
import type { ArticlePage, ArticleService } from '../articles';
import type { UserService } from '../identity';
import type { BookmarksTable } from './bookmarks.table';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

const DEFAULT_LIMIT = 20;

function bounded(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value) || value < 0) return fallback;
  return Math.min(Math.floor(value), max);
}

/** A user's private reading list. */
export class BookmarkService {
  constructor(
    users: UserService,
    private readonly articles: ArticleService,
    private readonly bookmarks: Repository<typeof BookmarksTable>,
  ) {
    articles.onDelete((articleId) => this.dropArticle(articleId));
    users.onDelete((userId) => this.dropUser(userId));
  }

  /** Bookmarks an article; bookmarking twice keeps the first bookmark. 404 when the article is unknown. */
  async add(userId: string, slug: string): Promise<Bookmark> {
    const article = await this.articles.ref(slug);
    const existing = await this.bookmarks.get({ userId, articleId: article.id });
    const row =
      existing ?? (await this.bookmarks.save({ userId, articleId: article.id, createdAt: new Date().toISOString() }));
    return { slug, createdAt: new Date(row.createdAt).toISOString() };
  }

  /** Removes a bookmark, also when there is none. 404 when the article is unknown. */
  async remove(userId: string, slug: string): Promise<void> {
    const article = await this.articles.ref(slug);
    await this.bookmarks.delete({ userId, articleId: article.id });
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    const article = await this.articles.ref(slug);
    return this.bookmarks.exists({ userId, articleId: article.id });
  }

  /** The user's bookmarked articles, newest bookmark first, without those of the authors the viewer blocks. */
  async list(userId: string, query: { limit?: number; offset?: number }, viewerId = userId): Promise<ArticlePage> {
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const all = await this.bookmarks.find({ userId }, { orderBy: 'createdAt DESC' });
    const visible = await this.articles.visibleIds(
      all.map((row) => row.articleId),
      viewerId,
    );
    const page = visible.slice(offset, offset + limit);
    return { articles: await this.articles.itemsByIds(page, viewerId), articlesCount: visible.length };
  }

  /** All the bookmarks of a user, oldest first, also those of the authors they block. */
  async exportOf(userId: string): Promise<Bookmark[]> {
    const conn = await this.bookmarks.conn('read');
    const rows = await conn<{ articleId: string; createdAt: string }[]>`
      SELECT article_id, created_at FROM bookmarks WHERE user_id = ${userId} ORDER BY created_at, article_id
    `;
    const articles = await this.articles.titlesByIds(rows.map((row) => row.articleId));
    return rows.flatMap((row) => {
      const article = articles.get(row.articleId);
      return article ? { slug: article.slug, createdAt: new Date(row.createdAt).toISOString() } : [];
    });
  }

  private async dropUser(userId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE user_id = ${userId}`;
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
