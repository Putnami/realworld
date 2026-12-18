import { Int } from '@putnami/application';
import { ConduitService } from '../../../../../server/conduit';
import { apiEndpoint, userIdOf } from '../../../../../server/http';

/** Delete a comment: only its author may. */
export default apiEndpoint()
  .params({ slug: String, id: Int })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => {
    await ctx.deps.conduit.deleteComment(userIdOf(ctx.user), ctx.params.slug, ctx.params.id);
  });
