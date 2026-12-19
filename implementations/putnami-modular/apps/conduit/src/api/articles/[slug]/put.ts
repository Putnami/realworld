import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { bodyOf, currentUserId } from '../../../lib/api';

/** PUT /api/articles/:slug */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const input = await bodyOf(ctx.req, 'article');
    return { article: await ctx.deps.articles.update(currentUserId(ctx), ctx.params.slug, input) };
  });
