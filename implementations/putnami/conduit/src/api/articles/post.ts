import { endpoint, json } from '@putnami/application';
import { ArticleService } from '../../articles';
import { userIdOf } from '../../auth';
import { section } from '../../lib';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const article = await ctx.deps.articles.create(userIdOf(ctx.user) ?? 0, await section(ctx.body(), 'article'));
    return json({ article }, { status: 201 });
  });
