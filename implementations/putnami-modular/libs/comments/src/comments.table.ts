import type { InferTable } from '@putnami/database';
import { Column, DateIso, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/**
 * Comments, owned by the comments module. `article_id` and `author_id` are ids
 * of the articles and identity modules: no foreign key crosses the boundary,
 * and the articles module tells this one when an article goes.
 */
export const CommentsTable = Table('comments', {
  id: Key(Number),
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
          name: '20260101000400-create-comments',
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
