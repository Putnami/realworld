import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';

export default endpoint()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.get(ctx.params.slug, userIdOf(ctx.user)) }));
