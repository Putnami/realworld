import { sqlSourceInline } from '@putnami/database';

/** The comments of the articles; CommentService reads them joined with their authors. */
export const commentsMigrations = {
  name: 'comments-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-3-comments',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000003-create-comments',
          sql: `CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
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
