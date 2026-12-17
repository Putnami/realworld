import type { Application, Module, Plugin } from '@putnami/application';
import { ArticleService } from 'articles';
import { CommentService } from 'comments';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { Config, Default, useConfig, useLogger } from '@putnami/runtime';

/** `seed.enabled` (default true): create the demo users and articles at startup when they are missing. */
export const SeedConfig = Config('seed', { enabled: Default(Boolean, true) });

const DEMO_PASSWORD = 'password123';

const ARTICLES = [
  {
    author: 'johndoe',
    title: 'Welcome to Conduit',
    description: 'What this place is about',
    body: 'Conduit is a place to share your knowledge.\n\nWrite in **markdown**, follow authors, favorite what you like.',
    tagList: ['welcome', 'realworld'],
  },
  {
    author: 'johndoe',
    title: 'How to build webapps that scale',
    description: 'Some lessons learned the hard way',
    body: '## Measure first\n\nScaling starts with knowing where the time goes.\n\n- Profile\n- Cache\n- Repeat',
    tagList: ['programming', 'architecture'],
  },
  {
    author: 'janedoe',
    title: 'A modular monolith in practice',
    description: 'Domains, modules and boundaries',
    body: 'Each domain owns its tables and exposes services; the application composes them.',
    tagList: ['architecture', 'typescript'],
  },
  {
    author: 'johndoe',
    title: 'Markdown cheat sheet',
    description: 'The syntax in one page',
    body: '# Title\n\n*emphasis*, **strong**, `code`\n\n> a quote\n\n1. one\n2. two',
    tagList: ['markdown'],
  },
];

/**
 * Creates the demo users `johndoe` and `janedoe` and their articles, through
 * the domains' public services, so that the demo data follows the same rules
 * as everything else. It runs once the services started, and only when
 * `johndoe` does not exist yet.
 */
export class DemoSeed implements Plugin {
  readonly name = 'demo-seed';

  async start(owner: Module): Promise<void> {
    if (!useConfig(SeedConfig).enabled) return;
    const context = (owner.getRoot() as Application).context;
    const identity = context.get(IdentityService);
    if (await identity.findByUsername('johndoe')) return;

    const articles = context.get(ArticleService);
    const profiles = context.get(ProfileService);
    const comments = context.get(CommentService);
    const john = await identity.register({ username: 'johndoe', email: 'john@example.com', password: DEMO_PASSWORD });
    const jane = await identity.register({ username: 'janedoe', email: 'jane@example.com', password: DEMO_PASSWORD });
    await identity.update(john.id, { bio: 'I write about the web and how to build it.' });
    const ids: Record<string, string> = { johndoe: john.id, janedoe: jane.id };
    for (const { author, ...input } of ARTICLES) {
      // biome-ignore lint/performance/noAwaitInLoops: the demo articles are created in order, so their dates are too
      const article = await articles.create(ids[author] as string, input);
      if (author === 'johndoe') await comments.add(jane.id, article.slug, { body: 'Thanks for sharing!' });
    }
    await profiles.follow(jane.id, 'johndoe');
    useLogger('demo-seed').info('demo users and articles created', { users: 2, articles: ARTICLES.length });
  }
}
