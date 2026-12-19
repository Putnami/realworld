import { sqlSourceInline } from '@putnami/database';

/**
 * The demo data the E2E suite expects: the user `johndoe` (password `password123`)
 * and a few of his articles. A versioned migration, so it runs once per database.
 */
export const demoSeed = {
  name: 'demo-seed',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'conduit-9-demo-seed',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20260101000900-seed-johndoe',
          sql: `
          INSERT INTO users (username, email, password_hash, bio, image) VALUES
            ('johndoe', 'john@example.com', '$2b$10$c61xLTeF.yB2zGX5jf0mwetquaLQa2mUokhJqCOiRoh6tQFWKzVsG',
             'Demo user of Conduit.', NULL)
          ON CONFLICT DO NOTHING;
          INSERT INTO articles (slug, title, description, body, author_id, created_at, updated_at)
          SELECT v.slug, v.title, v.description, v.body, u.id, now() - v.age, now() - v.age
          FROM users u, (VALUES
            ('welcome-to-conduit', 'Welcome to Conduit', 'A first look at the demo', E'# Welcome\\n\\nConduit is a **Medium** clone.', interval '3 days'),
            ('how-to-train-your-dragon', 'How to train your dragon', 'Ever wonder how?', E'It takes a Jacobian.\\n\\n- patience\\n- fire', interval '2 days'),
            ('markdown-in-practice', 'Markdown in practice', 'Writing articles with markdown', E'## Lists\\n\\n1. one\\n2. two\\n\\n\`code\` and *emphasis*.', interval '1 day')
          ) AS v(slug, title, description, body, age)
          WHERE u.username = 'johndoe'
          ON CONFLICT DO NOTHING;
          INSERT INTO article_tags (article_id, tag, position)
          SELECT a.id, t.tag, t.position FROM articles a JOIN (VALUES
            ('welcome-to-conduit', 'welcome', 0), ('welcome-to-conduit', 'introduction', 1),
            ('how-to-train-your-dragon', 'dragons', 0), ('how-to-train-your-dragon', 'training', 1),
            ('markdown-in-practice', 'markdown', 0)
          ) AS t(slug, tag, position) ON t.slug = a.slug
          ON CONFLICT DO NOTHING;`,
        },
      ],
    }),
  ],
};
