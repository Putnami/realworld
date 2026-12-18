import { sqlSourceInline } from '@putnami/database';

/** The Conduit schema: users, follows, articles, their tags, favorites and comments. */
export const conduitMigrations = {
  name: 'conduit-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261218000000-create-users',
          sql: `CREATE TABLE users (
            id SERIAL PRIMARY KEY,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            bio TEXT,
            image TEXT
          );
          CREATE TABLE follows (
            follower_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            followee_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (follower_id, followee_id)
          );`,
          down: 'DROP TABLE follows; DROP TABLE users;',
        },
        {
          name: '20261218000100-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX articles_author_idx ON articles (author_id);
          CREATE INDEX articles_created_idx ON articles (created_at DESC, id DESC);
          CREATE TABLE article_tags (
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag_idx ON article_tags (tag);
          CREATE TABLE favorites (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            PRIMARY KEY (user_id, article_id)
          );
          CREATE TABLE comments (
            id SERIAL PRIMARY KEY,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            body TEXT NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
          CREATE INDEX comments_article_idx ON comments (article_id);`,
          down: 'DROP TABLE comments; DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
      ],
    }),
  ],
};
