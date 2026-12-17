import { Column, DateIso, Int, Key, Repository, sqlSourceInline, Table, Uuid } from '@putnami/database';
import { iso } from 'kernel';

/** The comments table, owned by the comments domain; article and author ids come from other domains. */
export const CommentsTable = Table('comments', {
  id: Key(Int),
  articleId: Column(Uuid),
  authorId: Column(Uuid),
  body: Column(String),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});

export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261217000300-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id UUID NOT NULL,
            author_id UUID NOT NULL,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article_idx ON comments (article_id, created_at);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};

export interface CommentRecord {
  id: number;
  articleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
}

interface RawComment extends Omit<CommentRecord, 'createdAt' | 'updatedAt'> {
  createdAt: unknown;
  updatedAt: unknown;
}

const toRecord = (row: RawComment): CommentRecord => ({
  ...row,
  id: Number(row.id),
  createdAt: iso(row.createdAt),
  updatedAt: iso(row.updatedAt),
});

/** The repository of the comments table, private to the comments module. */
export class CommentRepository extends Repository<typeof CommentsTable> {
  constructor() {
    super(CommentsTable);
  }

  async add(articleId: string, authorId: string, body: string): Promise<CommentRecord> {
    const [row] = await this.sql<RawComment[]>`
      INSERT INTO comments (article_id, author_id, body) VALUES (${articleId}, ${authorId}, ${body}) RETURNING *`;
    return toRecord(row as RawComment);
  }

  async ofArticle(articleId: string): Promise<CommentRecord[]> {
    const conn = await this.conn('read');
    const rows = await conn<
      RawComment[]
    >`SELECT * FROM comments WHERE article_id = ${articleId} ORDER BY created_at DESC, id DESC`;
    return rows.map(toRecord);
  }

  async byId(articleId: string, id: number): Promise<CommentRecord | undefined> {
    const conn = await this.conn('read');
    const rows = await conn<RawComment[]>`SELECT * FROM comments WHERE article_id = ${articleId} AND id = ${id}`;
    return rows[0] ? toRecord(rows[0]) : undefined;
  }

  async remove(id: number): Promise<void> {
    await this.sql`DELETE FROM comments WHERE id = ${id}`;
  }

  async removeOfArticle(articleId: string): Promise<void> {
    await this.sql`DELETE FROM comments WHERE article_id = ${articleId}`;
  }
}
