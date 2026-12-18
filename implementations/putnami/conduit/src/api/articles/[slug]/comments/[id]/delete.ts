import { endpoint } from '@putnami/application';
import { deleteComment } from '../../../../../server/articles';
import { userId } from '../../../../../server/http';

/** DELETE /api/articles/:slug/comments/:id: 204. */
export default endpoint()
  .params({ slug: String, id: String })
  .handle(async (ctx) => {
    await deleteComment(userId(ctx), ctx.params.slug, ctx.params.id);
  });
