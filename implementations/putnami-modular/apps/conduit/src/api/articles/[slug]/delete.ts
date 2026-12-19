import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { currentUserId } from '../../../lib/api';

/** DELETE /api/articles/:slug */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.delete(currentUserId(ctx), ctx.params.slug);
  });
