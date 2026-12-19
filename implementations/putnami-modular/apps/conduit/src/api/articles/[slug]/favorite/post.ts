import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { currentUserId } from '../../../../lib/api';

/** POST /api/articles/:slug/favorite */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.favorite(currentUserId(ctx), ctx.params.slug) }));
