import type { Repository } from '@putnami/database';
import type { ArticleList, ArticleService } from 'articles';
import type { PageRequest } from 'kernel';
import type { BookmarksTable } from './bookmarks.table';

export interface Bookmark {
  slug: string;
  createdAt: string;
}

/** Private bookmarks: a user's reading list, newest first. */
export class BookmarkService {
  constructor(
    private readonly bookmarks: Repository<typeof BookmarksTable>,
    private readonly articles: ArticleService,
  ) {
    articles.onDelete((articleId) => this.removeAllOf(articleId));
  }

  /** Bookmarks an article; bookmarking it again keeps the first bookmark. */
  async add(userId: string, slug: string): Promise<Bookmark> {
    const articleId = await this.articles.idOf(slug);
    await this.bookmarks.sql`
      INSERT INTO bookmarks (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    const row = await this.bookmarks.get({ userId, articleId });
    return { slug, createdAt: new Date(row?.createdAt as string).toISOString() };
  }

  /** Removes a bookmark; removing one that does not exist is not an error. */
  async remove(userId: string, slug: string): Promise<void> {
    const articleId = await this.articles.idOf(slug);
    await this.bookmarks.delete({ userId, articleId });
  }

  async isBookmarked(userId: string, slug: string): Promise<boolean> {
    return this.bookmarks.exists({ userId, articleId: await this.articles.idOf(slug) });
  }

  /** The user's bookmarked articles, as list items, the newest bookmark first. */
  async list(userId: string, page: PageRequest): Promise<ArticleList> {
    const conn = await this.bookmarks.conn('read');
    const [count] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM bookmarks WHERE user_id = ${userId}`;
    const rows = await conn<{ articleId: string }[]>`
      SELECT article_id AS "articleId" FROM bookmarks WHERE user_id = ${userId}
      ORDER BY created_at DESC, article_id LIMIT ${page.limit} OFFSET ${page.offset}`;
    return {
      articles: await this.articles.summaries(
        rows.map((r) => r.articleId),
        userId,
      ),
      articlesCount: count?.n ?? 0,
    };
  }

  private async removeAllOf(articleId: string) {
    await this.bookmarks.sql`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }
}
