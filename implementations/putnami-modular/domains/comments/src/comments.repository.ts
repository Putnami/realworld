import { Repository } from '@putnami/database';
import { CommentsTable } from './comments.table';

export interface CommentRecord {
  id: number;
  articleId: number;
  authorId: number;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

export class CommentsRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  async insert(articleId: number, authorId: number, body: string): Promise<CommentRecord> {
    const [row] = await this.sql<CommentRecord[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING *`;
    return row as CommentRecord;
  }

  async ofArticle(articleId: number): Promise<CommentRecord[]> {
    const conn = await this.conn('read');
    return conn<
      CommentRecord[]
    >`SELECT * FROM comments WHERE article_id = ${articleId} ORDER BY created_at DESC, id DESC`;
  }

  async byId(articleId: number, id: number): Promise<CommentRecord | undefined> {
    const conn = await this.conn('read');
    const [row] = await conn<CommentRecord[]>`SELECT * FROM comments WHERE article_id = ${articleId} AND id = ${id}`;
    return row;
  }

  async remove(id: number): Promise<void> {
    await this.sql`DELETE FROM comments WHERE id = ${id}`;
  }

  async removeOfArticle(articleId: number): Promise<void> {
    await this.sql`DELETE FROM comments WHERE article_id = ${articleId}`;
  }
}
