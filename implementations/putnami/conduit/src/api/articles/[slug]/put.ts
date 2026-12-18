import { endpoint } from '@putnami/application';
import { updateArticle } from '../../../server/articles';
import { envelope, userId } from '../../../server/http';

/** PUT /api/articles/:slug */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({
    article: await updateArticle(userId(ctx), ctx.params.slug, envelope(await ctx.body(), 'article')),
  }));
