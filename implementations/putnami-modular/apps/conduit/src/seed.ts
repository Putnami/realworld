import { Application, type Module, type Plugin } from '@putnami/application';
import { ArticleService } from 'articles';
import { IdentityService } from 'identity';

const DEMO_PASSWORD = 'password123';

const demoUsers = [
  {
    username: 'johndoe',
    email: 'john@example.com',
    bio: 'I write about the RealWorld stack.',
    articles: [
      {
        title: 'Welcome to Conduit',
        description: 'What this demo is about',
        body: 'Conduit is a **Medium.com clone** built to show how a stack handles a real application.\n\nIt has articles, comments, tags and profiles.',
        tagList: ['welcome', 'realworld'],
      },
      {
        title: 'How to build webapps that scale',
        description: 'A short note on scaling',
        body: 'Start simple. Measure. Then *split* what needs splitting.',
        tagList: ['architecture', 'realworld'],
      },
      {
        title: 'A modular monolith',
        description: 'One executable, several domains',
        body: 'Each domain owns its tables and exposes services.\n\n## Why\n\nBoundaries you can check.',
        tagList: ['architecture', 'modules'],
      },
    ],
  },
  {
    username: 'janedoe',
    email: 'jane@example.com',
    bio: null,
    articles: [
      {
        title: 'Notes from the other author',
        description: 'A second voice in the feed',
        body: 'The global feed shows every author.',
        tagList: ['realworld'],
      },
    ],
  },
];

/** Creates the demo users and their articles once, through the domain services. */
class DemoSeedPlugin implements Plugin {
  readonly name = 'demo-seed';

  async start(owner: Module): Promise<void> {
    if (process.env['CONDUIT_SEED'] === 'false') return;
    const app = owner.getRoot();
    if (!(app instanceof Application)) return;
    const identity = app.context.get(IdentityService);
    const articles = app.context.get(ArticleService);
    for (const demo of demoUsers) {
      if (await identity.findByUsername(demo.username)) continue;
      const user = await identity.register({ username: demo.username, email: demo.email, password: DEMO_PASSWORD });
      if (demo.bio) {
        const id = (await identity.findByUsername(demo.username))?.id as string;
        await identity.update(id, { bio: demo.bio });
      }
      const id = (await identity.findByUsername(user.username))?.id as string;
      for (const article of demo.articles) await articles.create(id, article);
    }
  }
}

export const demoSeed = () => new DemoSeedPlugin();
