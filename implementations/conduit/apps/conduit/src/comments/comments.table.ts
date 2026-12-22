import { Column, DateIso, Int, Key, sqlSourceInline, Table, Uuid } from '@putnami/database';

/** The comments. */
export const CommentsTable = Table('comments', {
  id: Key(Int),
  articleId: Column(Uuid),
  authorId: Column(Uuid),
  body: Column(String),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000400-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id UUID NOT NULL,
            author_id UUID NOT NULL,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article ON comments (article_id);`,
          down: 'DROP TABLE comments;',
        },
        {
          name: '20261222000900-index-comments-author',
          sql: 'CREATE INDEX comments_author ON comments (author_id);',
          down: 'DROP INDEX comments_author;',
        },
      ],
    }),
  ],
};
