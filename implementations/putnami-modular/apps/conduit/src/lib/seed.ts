import { Application, type Module, type Plugin } from '@putnami/application';
import { ArticleService } from 'articles';
import { IdentityService } from 'identity';

const DEMO = { username: 'johndoe', email: 'john@example.com', password: 'password123' };

const ARTICLES = [
  {
    title: 'Welcome to Conduit',
    description: 'What this place is for',
    body: 'Conduit is a place to share your knowledge.\n\nWrite an article, follow authors and favorite what you like.',
    tagList: ['welcome', 'conduit'],
  },
  {
    title: 'How to build webapps that scale',
    description: 'A short guide to scaling',
    body: '## Start simple\n\nOne server, one database, and measure before you optimize.',
    tagList: ['programming', 'webdev'],
  },
  {
    title: 'The song you will not stop singing',
    description: 'On earworms',
    body: 'Some melodies stay with you for days. Here is why.',
    tagList: ['music'],
  },
];

/** Creates the demo user johndoe and a few articles once, through the domain services. */
export class DemoSeed implements Plugin {
  readonly name = 'demo-seed';

  async start(owner: Module): Promise<void> {
    if (process.env['CONDUIT_SEED'] === 'false') return;
    const root = owner.getRoot();
    if (!(root instanceof Application)) return;
    const identity = root.context.get(IdentityService);
    if (await identity.byUsername(DEMO.username)) return;
    await identity.register(DEMO);
    const john = await identity.byUsername(DEMO.username);
    if (!john) return;
    const articles = root.context.get(ArticleService);
    for (const article of ARTICLES) {
      // biome-ignore lint/performance/noAwaitInLoops: one after the other, so that their dates keep this order
      await articles.create(john.id, article);
    }
  }
}
