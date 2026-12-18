import { Repository } from '@putnami/database';
import { BookmarksTable } from './bookmarks.table';

export class BookmarksRepository extends Repository<typeof BookmarksTable> {
  constructor() {
    super(BookmarksTable);
  }

  /** Adds the bookmark once and answers its first creation time. */
  async add(userId: number, articleId: number): Promise<Date> {
    await this.sql`INSERT INTO bookmarks (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    const [row] = await this.sql<{ createdAt: Date }[]>`
      SELECT created_at FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return (row as { createdAt: Date }).createdAt;
  }

  async remove(userId: number, articleId: number): Promise<void> {
    await this.sql`DELETE FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async removeOfArticle(articleId: number): Promise<void> {
    await this.sql`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }

  async isBookmarked(userId: number, articleId: number): Promise<boolean> {
    const conn = await this.conn('read');
    const [row] = await conn<{ n: number }[]>`
      SELECT count(*)::int AS n FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return (row?.n ?? 0) > 0;
  }

  /** The article ids `userId` bookmarked, newest bookmark first, and their total. */
  async page(userId: number, limit: number, offset: number): Promise<{ articleIds: number[]; total: number }> {
    const conn = await this.conn('read');
    const [count] = await conn<{ n: number }[]>`SELECT count(*)::int AS n FROM bookmarks WHERE user_id = ${userId}`;
    const rows = await conn<{ articleId: number }[]>`
      SELECT article_id FROM bookmarks WHERE user_id = ${userId}
      ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`;
    return { articleIds: rows.map((row) => row.articleId), total: count?.n ?? 0 };
  }
}
