import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, userIdOf } from '../../../server/http';

/** Delete an article: only its author may. */
export default apiEndpoint()
  .params({ slug: String })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => {
    await ctx.deps.conduit.deleteArticle(userIdOf(ctx.user), ctx.params.slug);
  });
