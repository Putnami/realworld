import type { Repository } from '@putnami/database';
import type { ArticlePage, ArticleService } from '../articles';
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
    private readonly articles: ArticleService,
    private readonly bookmarks: Repository<typeof BookmarksTable>,
  ) {
    articles.onDelete((articleId) => this.dropArticle(articleId));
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

  /** The user's bookmarked articles, newest bookmark first, as list items. */
  async list(userId: string, query: { limit?: number; offset?: number }, viewerId?: string): Promise<ArticlePage> {
    const limit = bounded(query.limit, DEFAULT_LIMIT, 100);
    const offset = bounded(query.offset, 0, Number.MAX_SAFE_INTEGER);
    const all = await this.bookmarks.find({ userId }, { orderBy: 'createdAt DESC' });
    const visible = await this.articles.visibleIds(
      all.map((row) => row.articleId),
      viewerId ?? userId,
    );
    const page = visible.slice(offset, offset + limit);
    return { articles: await this.articles.itemsByIds(page, viewerId ?? userId), articlesCount: visible.length };
  }

  /** The user's bookmarks, oldest first. */
  async exportOf(userId: string): Promise<Bookmark[]> {
    const rows = await this.bookmarks.find({ userId }, { orderBy: 'createdAt ASC' });
    const headings = await this.articles.headings(rows.map((row) => row.articleId));
    return rows.map((row) => ({
      slug: headings.get(row.articleId)?.slug ?? '',
      createdAt: new Date(row.createdAt).toISOString(),
    }));
  }

  /** Drops the bookmarks of a user. */
  async dropUser(userId: string): Promise<void> {
    await this.bookmarks.deleteMany({ userId });
  }

  private async dropArticle(articleId: string): Promise<void> {
    const conn = await this.bookmarks.conn();
    await conn`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
