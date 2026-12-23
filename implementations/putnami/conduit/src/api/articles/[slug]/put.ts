import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';
import { section } from '../../../lib';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({
    article: await ctx.deps.articles.update(
      ctx.params.slug,
      userIdOf(ctx.user) ?? 0,
      await section(ctx.body(), 'article'),
    ),
  }));
