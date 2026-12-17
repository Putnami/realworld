import { sqlSourceInline } from '@putnami/database';

/** Bcrypt hash of `password123`, the password of the seeded demo users. */
const DEMO_PASSWORD_HASH = '$2b$10$hEU91JY.0og.blJzqGDn3.cL1l664VS1ZuiDYf6og8jjKsFNUdnrq';

/** The Conduit schema and its demo seed, applied at startup in name order. */
export const conduitMigrations = {
  name: 'conduit-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261217000000-create-users',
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
          name: '20261217000100-create-articles',
          sql: `CREATE TABLE articles (
            id SERIAL PRIMARY KEY,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            body TEXT NOT NULL,
            author_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX articles_author_idx ON articles(author_id);
          CREATE INDEX articles_created_idx ON articles(created_at DESC);
          CREATE TABLE article_tags (
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            tag TEXT NOT NULL,
            position INT NOT NULL,
            PRIMARY KEY (article_id, tag)
          );
          CREATE INDEX article_tags_tag_idx ON article_tags(tag);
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
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp()
          );
          CREATE INDEX comments_article_idx ON comments(article_id);`,
          down: 'DROP TABLE comments; DROP TABLE favorites; DROP TABLE article_tags; DROP TABLE articles;',
        },
        {
          name: '20261217000200-seed-demo-user',
          sql: `INSERT INTO users (username, email, password_hash, bio, image) VALUES
            ('johndoe', 'john@example.com', '${DEMO_PASSWORD_HASH}', 'I write about the web.', NULL)
          ON CONFLICT DO NOTHING;
          INSERT INTO articles (slug, title, description, body, author_id, created_at, updated_at)
          SELECT v.slug, v.title, v.description, v.body, u.id, v.at, v.at
          FROM (VALUES
            ('welcome-to-conduit', 'Welcome to Conduit', 'A first look at this place',
             E'# Welcome\\n\\nConduit is a place to **share your knowledge**.', now() - interval '3 days'),
            ('how-to-train-your-dragon', 'How to train your dragon', 'Ever wonder how?',
             E'It takes a *lot* of patience.\\n\\n- Feed it\\n- Pet it', now() - interval '2 days'),
            ('the-joy-of-markdown', 'The joy of Markdown', 'Writing without the noise',
             E'## Why Markdown\\n\\nPlain text that reads well.', now() - interval '1 day')
          ) AS v(slug, title, description, body, at)
          CROSS JOIN (SELECT id FROM users WHERE username = 'johndoe') u
          ON CONFLICT DO NOTHING;
          INSERT INTO article_tags (article_id, tag, position)
          SELECT a.id, t.tag, t.position FROM (VALUES
            ('welcome-to-conduit', 'welcome', 0), ('welcome-to-conduit', 'conduit', 1),
            ('how-to-train-your-dragon', 'dragons', 0), ('how-to-train-your-dragon', 'training', 1),
            ('the-joy-of-markdown', 'markdown', 0), ('the-joy-of-markdown', 'writing', 1)
          ) AS t(slug, tag, position)
          JOIN articles a ON a.slug = t.slug
          ON CONFLICT DO NOTHING;`,
          down: "DELETE FROM users WHERE username = 'johndoe';",
        },
        {
          name: '20261217000300-create-bookmarks',
          sql: `CREATE TABLE bookmarks (
            user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            article_id INT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
            PRIMARY KEY (user_id, article_id)
          );
          CREATE INDEX bookmarks_user_created_idx ON bookmarks(user_id, created_at DESC);`,
          down: 'DROP TABLE bookmarks;',
        },
      ],
    }),
  ],
};
