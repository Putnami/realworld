import { database } from '@putnami/database';
import { slugify } from '../articles/articles.service';

const DEMO_PASSWORD = 'password123';

const AUTHORS = [
  { username: 'johndoe', email: 'john@example.com', bio: 'A demo author of Conduit.', image: null },
  { username: 'janedoe', email: 'jane@example.com', bio: null, image: null },
];

const ARTICLES = [
  {
    author: 'johndoe',
    title: 'Welcome to Conduit',
    description: 'What this demo is about',
    body: 'Conduit is a **Medium clone** built to compare frameworks.\n\n- Write articles\n- Follow authors\n- Favorite what you like',
    tags: ['welcome', 'conduit'],
  },
  {
    author: 'johndoe',
    title: 'How to write good markdown',
    description: 'Headings, lists and emphasis',
    body: '# Headings\n\nUse `#` for headings.\n\n## Lists\n\n1. One\n2. Two',
    tags: ['markdown', 'writing'],
  },
  {
    author: 'janedoe',
    title: 'Server-rendered pages still matter',
    description: 'Fast first paint, no spinner',
    body: 'A page rendered on the server shows its content at once.',
    tags: ['ssr', 'web'],
  },
];

/** Creates the demo users and their articles once, when `johndoe` does not exist yet. */
export async function seed(): Promise<void> {
  const db = await database();
  const existing = await db`SELECT 1 FROM users WHERE username = 'johndoe'`;
  if (existing.length > 0) return;
  const hash = await Bun.password.hash(DEMO_PASSWORD);
  const ids = new Map<string, string>();
  for (const author of AUTHORS) {
    const id = crypto.randomUUID();
    ids.set(author.username, id);
    await db`INSERT INTO users (id, username, email, password_hash, bio, image)
      VALUES (${id}, ${author.username}, ${author.email}, ${hash}, ${author.bio}, ${author.image})
      ON CONFLICT DO NOTHING`;
  }
  for (const [index, article] of ARTICLES.entries()) {
    const [row] = await db<{ id: number }[]>`
      INSERT INTO articles (slug, title, description, body, author_id, created_at, updated_at)
      VALUES (${slugify(article.title)}, ${article.title}, ${article.description}, ${article.body},
        ${ids.get(article.author)}, now() - make_interval(days => ${ARTICLES.length - index}), now() - make_interval(days => ${ARTICLES.length - index}))
      RETURNING id`;
    for (const [position, tag] of article.tags.entries()) {
      await db`INSERT INTO article_tags (article_id, tag, position) VALUES (${row?.id}, ${tag}, ${position})`;
    }
    await db`INSERT INTO comments (article_id, author_id, body)
      VALUES (${row?.id}, ${ids.get(article.author === 'johndoe' ? 'janedoe' : 'johndoe')}, 'Thanks for sharing!')`;
  }
}

/** The plugin that seeds the database once the migrations ran, unless SEED=false. */
export const seedPlugin = {
  name: 'conduit-seed',
  async start() {
    if (process.env['SEED'] === 'false') return;
    await seed();
  },
};
