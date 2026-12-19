import { Column, DateIso, Int, Key, Repository, sqlSourceInline, Table } from '@putnami/database';

/** Private bookmarks: one row per user and article, never counted nor shown to others. */
export const BookmarksTable = Table('bookmarks', {
  userId: Key(Int),
  articleId: Key(Int),
  createdAt: Column(DateIso),
});

export class BookmarksRepository extends Repository<typeof BookmarksTable> {
  constructor() {
    super(BookmarksTable);
  }

  /** Adds the bookmark when it is missing, and answers the time it was first made. */
  async add(userId: number, articleId: number): Promise<Date> {
    await this.sql`INSERT INTO bookmarks (user_id, article_id) VALUES (${userId}, ${articleId}) ON CONFLICT DO NOTHING`;
    const [row] = await this.sql<{ createdAt: Date }[]>`
      SELECT created_at FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return new Date(row?.createdAt ?? Date.now());
  }

  async remove(userId: number, articleId: number): Promise<void> {
    await this.sql`DELETE FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
  }

  async has(userId: number, articleId: number): Promise<boolean> {
    const sql = await this.conn('read');
    const rows = await sql`SELECT 1 FROM bookmarks WHERE user_id = ${userId} AND article_id = ${articleId}`;
    return rows.length > 0;
  }
}

export const bookmarksMigrations = {
  name: 'bookmarks-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-4-bookmarks',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261219000100-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX bookmarks_user_created ON bookmarks (user_id, created_at DESC);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};
