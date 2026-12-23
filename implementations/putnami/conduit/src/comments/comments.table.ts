import type { InferTable } from '@putnami/database';
import { Column, DateIso, Int, Key, sqlSourceInline, Table } from '@putnami/database';

export const CommentsTable = Table('comments', {
  id: Key(Int),
  articleId: Column(Int),
  authorId: Column(Int),
  body: Column(String),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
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
          name: '20261223000300-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article_idx ON comments (article_id);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};
