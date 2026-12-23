import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';

/** Deletes an article of the current user: 204. */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.remove(ctx.params.slug, userIdOf(ctx.user) ?? 0);
  });
