import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/viewer';

/** DELETE /api/articles/:slug: 204 */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.remove(ctx.params.slug, viewerId(ctx) ?? '');
  });
