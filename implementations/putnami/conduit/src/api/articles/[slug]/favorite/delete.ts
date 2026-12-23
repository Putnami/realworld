import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../../articles';
import { userIdOf } from '../../../../auth';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({
    article: await ctx.deps.articles.favorite(ctx.params.slug, userIdOf(ctx.user) ?? 0, false),
  }));
