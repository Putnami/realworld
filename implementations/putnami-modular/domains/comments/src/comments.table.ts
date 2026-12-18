import { Column, DateIso, Int, Key, Table, sqlSourceInline } from '@putnami/database';

export const CommentsTable = Table('comments', {
  id: Key(Int),
  articleId: Column(Int),
  authorId: Column(Int),
  body: Column(String),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

/** `article_id` and `author_id` belong to other domains: no foreign key across them. */
export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261218000300-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id INTEGER NOT NULL,
            author_id INTEGER NOT NULL,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX comments_article_idx ON comments (article_id);`,
          down: 'DROP TABLE comments;',
        },
      ],
    }),
  ],
};
