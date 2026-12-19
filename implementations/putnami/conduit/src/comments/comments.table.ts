import type { InferTable } from '@putnami/database';
import { Column, DateIso, Int, Key, Repository, sqlSourceInline, Table } from '@putnami/database';

export const CommentsTable = Table('comments', {
  id: Key(Int),
  articleId: Column(Int),
  authorId: Column(Int),
  body: Column(String),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

export type CommentRow = InferTable<typeof CommentsTable>;

export interface CommentRecord {
  id: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
  authorUsername: string;
  authorBio: string | null;
  authorImage: string | null;
  authorFollowing: boolean;
}

export class CommentsRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  async listFor(articleId: number, viewerId: number | undefined, id?: number): Promise<CommentRecord[]> {
    const sql = await this.conn('read');
    return sql<CommentRecord[]>`
      SELECT c.id, c.body, c.created_at, c.updated_at,
        u.username AS author_username, u.bio AS author_bio, u.image AS author_image,
        EXISTS (SELECT 1 FROM follows fo WHERE fo.follower_id = ${viewerId ?? -1} AND fo.followee_id = u.id) AS author_following
      FROM comments c JOIN users u ON u.id = c.author_id
      WHERE c.article_id = ${articleId} ${id === undefined ? sql`` : sql`AND c.id = ${id}`}
      ORDER BY c.created_at DESC, c.id DESC`;
  }

  async insert(articleId: number, authorId: number, body: string): Promise<number> {
    const [row] = await this.sql<{ id: number }[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING id`;
    return (row as { id: number }).id;
  }

  async remove(id: number): Promise<void> {
    await this.sql`DELETE FROM comments WHERE id = ${id}`;
  }
}

export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-3-comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000200-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX comments_article ON comments (article_id);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};
