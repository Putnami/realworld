import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../../articles/articles.service';
import { viewerId } from '../../../../auth/viewer';

/** DELETE /api/articles/:slug/favorite */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.favorite(ctx.params.slug, viewerId(ctx) ?? '', false) }));
