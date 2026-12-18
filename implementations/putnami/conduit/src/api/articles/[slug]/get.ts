import { endpoint } from '@putnami/application';
import { getArticle } from '../../../server/articles';
import { viewerId } from '../../../server/http';

/** GET /api/articles/:slug */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ article: await getArticle(ctx.params.slug, viewerId(ctx)) }));
