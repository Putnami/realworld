import { Repository } from '@putnami/database';
import { type CommentRow, CommentsTable } from './comments.table';

const toIso = (value: unknown): string => (value instanceof Date ? value : new Date(String(value))).toISOString();

/** Inserts a comment and lets Postgres number it. */
export class CommentRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  async insert(articleId: string, authorId: string, body: string): Promise<CommentRow> {
    const [row] = await this.sql<CommentRow[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}::uuid, ${authorId}::uuid, ${body})
      RETURNING id, article_id, author_id, body, created_at, updated_at`;
    if (!row) throw new Error('The comment was not inserted');
    return { ...row, createdAt: toIso(row.createdAt), updatedAt: toIso(row.updatedAt) };
  }

  async deleteForArticle(articleId: string): Promise<void> {
    await this.sql`DELETE FROM comments WHERE article_id = ${articleId}::uuid`;
  }
}
