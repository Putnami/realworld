import { sqlSourceInline } from '@putnami/database';

/**
 * The articles, their tags and their favorites. ArticleService reads them with joins,
 * in raw SQL, so no Table() is declared: the migration owns the tables.
 */
export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-2-articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261221000002-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_created_at ON articles (created_at DESC);
          CREATE TABLE article_tags (
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag ON article_tags (tag);
          CREATE TABLE favorites (
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, article_id)
          );`,
          down: 'DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
