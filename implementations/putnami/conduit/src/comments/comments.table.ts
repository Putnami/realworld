import type { InferTable } from '@putnami/database';
import { Column, DateIso, Int, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The comments table, with an integer id the database assigns. */
export const CommentsTable = Table('comments', {
  id: Key(Int, { autoGenerate: true }),
  articleId: Column(Uuid),
  authorId: Column(Uuid),
  body: Column(String),
  createdAt: Column(DateIso, { default: 'now()' }),
  updatedAt: Column(DateIso, { default: 'now()' }),
});

export type CommentRow = InferTable<typeof CommentsTable>;

export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000300-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id UUID NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article ON comments (article_id, created_at);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};
