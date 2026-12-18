import { endpoint } from '@putnami/application';
import { listComments } from '../../../../server/articles';
import { viewerId } from '../../../../server/http';

/** GET /api/articles/:slug/comments */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ comments: await listComments(ctx.params.slug, viewerId(ctx)) }));
