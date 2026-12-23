import { sqlSourceInline } from '@putnami/database';

/**
 * The demo data the E2E suite expects: the user `johndoe` (password `password123`) with a few articles,
 * tags and a comment. A migration, so it runs once per database, after the tables it fills.
 */
export const seedMigrations = {
  name: 'seed-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'seed',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261223000900-seed-demo-user',
          sql: `
          INSERT INTO users (username, email, password_hash, bio, image) VALUES
            ('johndoe', 'john@example.com', '$2b$10$LUNpH8wD8LGzjXYktcB16uuetwzmfRb86G1k2fM4pB8cPVoMllTwK',
             'I write about building web applications.', NULL)
          ON CONFLICT DO NOTHING;
          INSERT INTO articles (slug, title, description, body, tag_list, author_id, created_at, updated_at)
          SELECT v.slug, v.title, v.description, v.body, v.tags, u.id, v.at, v.at
          FROM users u, (VALUES
            ('welcome-to-conduit', 'Welcome to Conduit', 'A first look at the RealWorld demo app',
             E'Conduit is a social blogging site.\\n\\n## Why\\n\\nIt shows how a **real** application is built.',
             ARRAY['welcome', 'realworld'], now() - interval '3 days'),
            ('how-to-train-your-dragon', 'How to train your dragon', 'Ever wonder how?',
             E'It takes a Jacobian.\\n\\nAnd a lot of *patience*.', ARRAY['dragons', 'training'], now() - interval '2 days'),
            ('server-rendering-in-practice', 'Server rendering in practice', 'Pages that work without JavaScript',
             E'Render on the server, enhance in the browser.', ARRAY['realworld', 'ssr'], now() - interval '1 day')
          ) AS v(slug, title, description, body, tags, at)
          WHERE u.username = 'johndoe'
          ON CONFLICT DO NOTHING;
          INSERT INTO comments (article_id, author_id, body)
          SELECT a.id, a.author_id, 'Thanks for reading! Comments are welcome.'
          FROM articles a WHERE a.slug = 'welcome-to-conduit';`,
          down: "DELETE FROM users WHERE username = 'johndoe';",
        },
      ],
    }),
  ],
};
