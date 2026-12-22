import { sqlSourceInline } from '@putnami/database';

/** The demo data the E2E suite expects: the user johndoe (password `password123`), with articles and a comment. */
const JOHNDOE = '00000000-0000-4000-8000-000000000001';
const PASSWORD_HASH =
  '$argon2id$v=19$m=65536,t=2,p=1$0BSGOkTIkjNMoQkV+TPMMgiue+5DV7ZfcIR0XAS+TII$sg75RQxthV5sRbJEvw+lXiTxTZa/rNCAgdh7xkZzQEU';

const articles = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    slug: 'welcome-to-conduit-demo',
    title: 'Welcome to Conduit',
    description: 'What this place is about',
    body: 'Conduit is a place to **share your knowledge**.\n\nWrite an article, follow authors and favorite what you like.',
    tags: ['welcome', 'conduit'],
    at: '2026-01-01T10:00:00Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    slug: 'how-to-write-markdown-demo',
    title: 'How to write Markdown',
    description: 'A short guide to the syntax articles use',
    body: '# Headings\n\nUse `#` for headings, `*` for *emphasis* and backticks for `code`.',
    tags: ['markdown', 'guide'],
    at: '2026-01-02T10:00:00Z',
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    slug: 'building-realworld-apps-demo',
    title: 'Building RealWorld apps',
    description: 'The same app, built with every stack',
    body: 'RealWorld shows how a framework builds a **real** application, beyond a to-do list.',
    tags: ['realworld', 'conduit'],
    at: '2026-01-03T10:00:00Z',
  },
];

const q = (value: string) => `'${value.replaceAll("'", "''")}'`;

const seedSql = [
  `INSERT INTO users (id, username, email, password_hash, bio, image)
   VALUES (${q(JOHNDOE)}, 'johndoe', 'john@example.com', ${q(PASSWORD_HASH)}, 'I write the demo articles.', NULL)
   ON CONFLICT DO NOTHING;`,
  ...articles.flatMap((a) => [
    `INSERT INTO articles (id, slug, title, description, body, author_id, created_at, updated_at)
     VALUES (${q(a.id)}, ${q(a.slug)}, ${q(a.title)}, ${q(a.description)}, ${q(a.body)}, ${q(JOHNDOE)}, ${q(a.at)}, ${q(a.at)})
     ON CONFLICT DO NOTHING;`,
    ...a.tags.map(
      (tag, position) =>
        `INSERT INTO article_tags (article_id, tag, position) VALUES (${q(a.id)}, ${q(tag)}, ${position}) ON CONFLICT DO NOTHING;`,
    ),
  ]),
  `INSERT INTO comments (article_id, author_id, body) VALUES (${q('00000000-0000-4000-8000-000000000103')}, ${q(JOHNDOE)}, 'Thanks for reading!');`,
].join('\n');

export const seedMigrations = {
  name: 'seed-migrations',
  migrationSources: () => [
    sqlSourceInline({
      namespace: 'seed',
      datasource: { name: 'default', schema: 'public' },
      definitions: [
        {
          name: '20261222000900-seed-demo-user',
          sql: seedSql,
          down: `DELETE FROM users WHERE id = ${q(JOHNDOE)};`,
        },
      ],
    }),
  ],
};
