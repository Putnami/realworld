import { ConduitService } from './conduit';
import { UserRepository } from './repositories';

const DEMO_PASSWORD = 'password123';

const DEMO_USERS = [
  { username: 'johndoe', email: 'john@example.com', bio: 'Demo author of Conduit.' },
  { username: 'janedoe', email: 'jane@example.com', bio: 'Another demo author.' },
];

const DEMO_ARTICLES = [
  {
    author: 'johndoe',
    title: 'Welcome to Conduit',
    description: 'What this demo application is about',
    body: '# Welcome\n\nConduit is a **Medium clone** built to compare web frameworks.\n\n- Write articles\n- Follow authors\n- Favorite what you like',
    tagList: ['welcome', 'realworld'],
  },
  {
    author: 'johndoe',
    title: 'Writing articles in Markdown',
    description: 'Headings, lists, links and code',
    body: 'Article bodies are **Markdown**. Raw HTML is shown as text, never run.\n\n```ts\nconsole.log("hello");\n```',
    tagList: ['markdown', 'realworld'],
  },
  {
    author: 'janedoe',
    title: 'Following other authors',
    description: 'Your feed shows the articles of the authors you follow',
    body: 'Open a profile and press **Follow**: their articles then appear in *Your Feed*.',
    tagList: ['social'],
  },
  {
    author: 'johndoe',
    title: 'Tags and pagination',
    description: 'Browse the articles of one tag, ten per page',
    body: 'Click a popular tag in the sidebar to see its articles.',
    tagList: ['realworld', 'tags'],
  },
];

/**
 * The demo data the E2E suite expects in `ssr` mode: `johndoe` (password `password123`) and a few
 * articles. It runs once every plugin started, so after the migrations, and does nothing when
 * `johndoe` exists or `CONDUIT_SEED=false`.
 */
export const demoSeed = {
  name: 'conduit-demo-seed',
  async startupCompleted() {
    if (process.env['CONDUIT_SEED'] === 'false') return;
    const users = new UserRepository();
    if (await users.findOne({ username: 'johndoe' })) return;
    const conduit = new ConduitService();
    const ids = new Map<string, number>();
    for (const demo of DEMO_USERS) {
      await conduit.register({ ...demo, password: DEMO_PASSWORD });
      const row = await users.findOne({ username: demo.username });
      if (!row) continue;
      ids.set(demo.username, row.id);
      await conduit.updateUser(row.id, { bio: demo.bio });
    }
    for (const { author, ...article } of DEMO_ARTICLES) {
      const id = ids.get(author);
      if (id) await conduit.createArticle(id, article);
    }
  },
};
