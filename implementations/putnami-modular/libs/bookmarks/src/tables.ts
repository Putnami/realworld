import { Column, DateIso, Key, Repository, sqlSourceInline, Table, Uuid } from '@putnami/database';
import { iso } from 'kernel';

/** A user's private reading list, owned by the bookmarks domain; ids come from identity and articles. */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Uuid),
  articleId: Key(Uuid),
  createdAt: Column(DateIso, { default: 'now()' }),
});

export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261217010000-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id UUID NOT NULL,
            article_id UUID NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX bookmarks_user_created_idx ON bookmarks (user_id, created_at DESC);
          CREATE INDEX bookmarks_article_idx ON bookmarks (article_id);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};

/** The repository of the bookmarks table, private to the bookmarks module. */
export class BookmarkRepository extends Repository<typeof BookmarksTable> {
  constructor() {
    super(BookmarksTable);
  }

  /** Adds the bookmark unless it exists, and answers its creation time, the first one. */
  async add(userId: string, articleId: string): Promise<string> {
    await this.sql`INSERT INTO bookmarks (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    const [row] = await this.sql<{ createdAt: unknown }[]>`
      SELECT created_at FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return iso(row?.createdAt);
  }

  async remove(userId: string, articleId: string): Promise<void> {
    await this.sql`DELETE FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async removeOfArticle(articleId: string): Promise<void> {
    await this.sql`DELETE FROM bookmarks WHERE article_id = ${articleId}`;
  }

  async has(userId: string, articleId: string): Promise<boolean> {
    const conn = await this.conn('read');
    const rows = await conn`SELECT 1 FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return rows.length > 0;
  }

  /** A page of the user's bookmarked article ids, newest bookmark first, and their total. */
  async page(userId: string, limit: number, offset: number): Promise<{ ids: string[]; total: number }> {
    const conn = await this.conn('read');
    const rows = await conn<{ articleId: string; total: number }[]>`
      SELECT article_id, count(*) OVER ()::int AS total FROM bookmarks
      WHERE user_id = ${userId} ORDER BY created_at DESC, article_id LIMIT ${limit} OFFSET ${offset}`;
    if (rows.length === 0 && offset > 0) {
      const [count] = await conn<
        { total: number }[]
      >`SELECT count(*)::int AS total FROM bookmarks WHERE user_id = ${userId}`;
      return { ids: [], total: count?.total ?? 0 };
    }
    return { ids: rows.map((row) => row.articleId), total: rows[0]?.total ?? 0 };
  }
}
