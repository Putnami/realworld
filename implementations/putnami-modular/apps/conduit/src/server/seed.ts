import type { Application, Module, Plugin } from '@putnami/application';
import { Config, Default, useConfig, useLogger } from '@putnami/runtime';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';

export const SeedConfig = Config('seed', { demo: Default(Boolean, true) });

const DEMO_ARTICLES = [
  {
    title: 'Welcome to Conduit',
    description: 'What this demo is and how to use it',
    body: 'Conduit is a **Medium clone** built for the RealWorld project.\n\nSign up, follow authors and write your own articles.',
    tagList: ['welcome', 'realworld'],
  },
  {
    title: 'How to build webapps that scale',
    description: 'A few notes on modular monoliths',
    body: 'Cut the application by **business domain**.\n\n- identity\n- profiles\n- articles\n- comments',
    tagList: ['architecture', 'putnami'],
  },
  {
    title: 'Writing in Markdown',
    description: 'Headings, lists and links',
    body: '## A heading\n\nA paragraph with a [link](https://realworld.show/).',
    tagList: ['markdown'],
  },
];

/**
 * Creates the demo users `johndoe` and `janedoe` and a few articles once, after
 * the migrations ran, through the domains' public services. Turn it off with
 * `seed.demo: false`.
 */
export class DemoSeed implements Plugin {
  readonly name = 'demo-seed';

  async start(owner: Module): Promise<void> {
    if (!useConfig(SeedConfig).demo) return;
    const container = (owner.getRoot() as Application).getActiveContext();
    if (!container) return;
    const identity = container.get(IdentityService);
    if (await identity.findByUsername('johndoe')) return;
    const articles = container.get(ArticleService);
    const comments = container.get(CommentService);
    const profiles = container.get(ProfileService);
    const john = await identity.register({ username: 'johndoe', email: 'john@example.com', password: 'password123' });
    await identity.update(john.id, { bio: 'I write about the RealWorld project.' });
    const jane = await identity.register({ username: 'janedoe', email: 'jane@example.com', password: 'password123' });
    const [first, ...rest] = DEMO_ARTICLES;
    const welcome = await articles.create(jane.id, first!);
    for (const article of rest) await articles.create(john.id, article);
    await comments.add(john.id, welcome.slug, { body: 'Glad to be here!' });
    await profiles.follow(jane.id, 'johndoe');
    useLogger('seed').info('demo data created', { users: 2, articles: DEMO_ARTICLES.length });
  }
}

export const demoSeed = () => new DemoSeed();
