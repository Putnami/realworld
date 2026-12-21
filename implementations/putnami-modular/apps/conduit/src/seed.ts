import type { Module, Plugin } from '@putnami/application';
import { Application } from '@putnami/application';
import { ArticleService } from 'articles';
import { UserService, userIdOfToken } from 'identity';

const DEMO_ARTICLES = [
  {
    title: 'Welcome to Conduit',
    description: 'What this demo application is about',
    body: 'Conduit is a social blogging site.\n\nIt is built to compare **frameworks** on a real application.',
    tagList: ['welcome', 'realworld'],
  },
  {
    title: 'How to build webapps that scale',
    description: 'A few notes on modular monoliths',
    body: 'Cut by domain.\n\nKeep the boundaries in the build, not in a wiki.',
    tagList: ['architecture', 'realworld'],
  },
  {
    title: 'Server rendering without a client API',
    description: 'Pages and endpoints that share one service layer',
    body: 'The pages call the same services as the API, through dependency injection.',
    tagList: ['ssr'],
  },
];

/** Creates the demo users and articles once, through the domain services. */
export class DemoSeedPlugin implements Plugin {
  readonly name = 'conduit-demo-seed';

  async start(owner: Module): Promise<void> {
    const app = owner.getRoot();
    if (!(app instanceof Application) || process.env['CONDUIT_SEED'] === 'false') return;
    const users = app.context.get(UserService);
    const articles = app.context.get(ArticleService);
    await this.seedUser(users, articles, 'johndoe', DEMO_ARTICLES);
    await this.seedUser(users, articles, 'janedoe', [
      {
        title: 'Notes from Jane',
        description: 'A second author for the global feed',
        body: 'Hello from Jane.',
        tagList: ['realworld'],
      },
    ]);
  }

  private async seedUser(
    users: UserService,
    articles: ArticleService,
    username: string,
    drafts: readonly (typeof DEMO_ARTICLES)[number][],
  ): Promise<void> {
    if (await users.byUsername(username)) return;
    const { token } = await users.register({ username, email: `${username}@example.com`, password: 'password123' });
    const id = userIdOfToken(token);
    if (!id) return;
    for (const draft of drafts) await articles.create(id, draft);
  }
}
