import { database } from '@putnami/database';

const DEMO = [
  {
    username: 'johndoe',
    email: 'john@example.com',
    bio: 'Demo author of Conduit.',
    articles: [
      {
        slug: 'welcome-to-conduit',
        title: 'Welcome to Conduit',
        description: 'A first look at the RealWorld demo app',
        body: 'Conduit is a **Medium clone** built to show how a real application is put together.\n\nRead, write and comment.',
        tags: ['welcome', 'realworld'],
      },
      {
        slug: 'how-to-train-your-dragon',
        title: 'How to train your dragon',
        description: 'Ever wonder how?',
        body: 'It takes a Jacobian.\n\n- Be patient\n- Be kind',
        tags: ['dragons', 'training'],
      },
      {
        slug: 'markdown-is-fun',
        title: 'Markdown is fun',
        description: 'A short tour of the syntax',
        body: '# Headings\n\nSome *emphasis*, some `code` and a [link](https://example.com).',
        tags: ['markdown', 'realworld'],
      },
    ],
  },
  {
    username: 'janedoe',
    email: 'jane@example.com',
    bio: null,
    articles: [
      {
        slug: 'a-second-voice',
        title: 'A second voice',
        description: 'Another author on the global feed',
        body: 'Every feed needs more than one author.',
        tags: ['realworld'],
      },
    ],
  },
];

/** Creates the demo users and their articles once; the E2E suite expects `johndoe`. */
export async function seedDemoData(): Promise<void> {
  const sql = await database();
  const passwordHash = await Bun.password.hash('password123', { algorithm: 'bcrypt', cost: 4 });
  for (const user of DEMO) {
    const [existing] = await sql`SELECT id FROM users WHERE username = ${user.username}`;
    if (existing) continue;
    const [created] = await sql<{ id: number }[]>`
      INSERT INTO users (username, email, password_hash, bio)
      VALUES (${user.username}, ${user.email}, ${passwordHash}, ${user.bio}) RETURNING id`;
    for (const article of user.articles) {
      const [row] = await sql<{ id: number }[]>`
        INSERT INTO articles (slug, title, description, body, author_id)
        VALUES (${article.slug}, ${article.title}, ${article.description}, ${article.body}, ${created!.id})
        RETURNING id`;
      for (const [position, tag] of article.tags.entries()) {
        await sql`INSERT INTO article_tags (article_id, tag, position) VALUES (${row!.id}, ${tag}, ${position})`;
      }
    }
  }
}

/** A plugin that seeds the demo data once the migrations are applied. */
export const seedPlugin = {
  name: 'conduit-seed',
  start: async () => {
    if (process.env['CONDUIT_SEED'] === 'false') return;
    await seedDemoData();
  },
};
