import { Application, type Module, type Plugin } from '@putnami/application';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { IdentityService } from 'identity';

const DEMO_USERS = [
  { username: 'johndoe', email: 'john@example.com', password: 'password123', bio: 'A demo author of Conduit.' },
  { username: 'janedoe', email: 'jane@example.com', password: 'password123', bio: 'Another demo author.' },
];

const DEMO_ARTICLES = [
  {
    author: 'johndoe',
    title: 'Welcome to Conduit',
    description: 'What this demo application is about',
    body: '# Welcome\n\nConduit is a **Medium.com clone** built to show how a real application is put together.\n\n- articles\n- comments\n- profiles',
    tagList: ['welcome', 'realworld'],
  },
  {
    author: 'johndoe',
    title: 'How to build webapps that scale',
    description: 'A few notes on structure',
    body: 'Keep the domains apart, and let each one own its data.',
    tagList: ['architecture', 'realworld'],
  },
  {
    author: 'janedoe',
    title: 'A modular monolith in practice',
    description: 'One executable, several domains',
    body: 'Each domain is a project of the workspace, with its own tables and tests.',
    tagList: ['architecture', 'modules'],
  },
];

/**
 * Creates the demo users `johndoe` and `janedoe` and a few articles, through
 * the domain services, unless `johndoe` already exists. Set `SEED=false` to skip.
 */
export class DemoSeed implements Plugin {
  async start(owner: Module): Promise<void> {
    if (process.env['SEED'] === 'false' || !(owner instanceof Application)) return;
    const identity = owner.context.get(IdentityService);
    if (await identity.findByUsername('johndoe')) return;
    const articles = owner.context.get(ArticleService);
    const comments = owner.context.get(CommentService);
    const ids = new Map<string, string>();
    for (const demo of DEMO_USERS) {
      // biome-ignore lint/performance/noAwaitInLoops: the demo users are created one after the other on purpose.
      const user = await identity.register(demo);
      await identity.update(user.id, { bio: demo.bio });
      ids.set(demo.username, user.id);
    }
    for (const { author, ...article } of DEMO_ARTICLES) {
      // biome-ignore lint/performance/noAwaitInLoops: the articles keep their order of creation.
      const created = await articles.create(ids.get(author) as string, article);
      await comments.add(ids.get('janedoe') as string, created.slug, 'Thanks for sharing!');
    }
  }
}
