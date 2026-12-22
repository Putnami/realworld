import { Column, DateIso, Int, Key, Table, Uuid, sqlSourceInline } from '@putnami/database';

/** Comments reference articles and authors by id only: those tables belong to other domains. */
export const CommentsTable = Table('comments', {
  id: Key(Int, { autoGenerate: true }),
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
          name: '20261222000400-comments-create-comments',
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
