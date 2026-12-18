import { Column, DateIso, Int, Key, Table, sqlSourceInline } from '@putnami/database';

export const ArticlesTable = Table('articles', {
  id: Key(Int),
  slug: Column(String),
  title: Column(String),
  description: Column(String),
  body: Column(String),
  authorId: Column(Int),
  createdAt: Column(DateIso),
  updatedAt: Column(DateIso),
});

/**
 * Articles, their tags and favorites. `author_id` and `user_id` are user ids of
 * the identity domain, kept without a foreign key across domains.
 */
export const articlesMigrations = {
  name: 'articles-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'articles',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261218000200-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id INTEGER NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_created_idx ON articles (created_at DESC, id DESC);
          CREATE TABLE article_tags (
            article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INTEGER NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag_idx ON article_tags (tag);
          CREATE TABLE favorites (
            user_id INTEGER NOT NULL,
            article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX favorites_article_idx ON favorites (article_id);`,
          down: 'DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
