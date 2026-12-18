import { endpoint } from '@putnami/application';
import { deleteArticle } from '../../../server/articles';
import { userId } from '../../../server/http';

/** DELETE /api/articles/:slug: 204. */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    await deleteArticle(userId(ctx), ctx.params.slug);
  });
