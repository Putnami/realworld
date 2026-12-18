import { ConduitService } from '../../../../server/conduit';
import { apiEndpoint, userIdOf } from '../../../../server/http';

/** Unfavorite an article. */
export default apiEndpoint()
  .params({ slug: String })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({
    article: await ctx.deps.conduit.favorite(userIdOf(ctx.user), ctx.params.slug, false),
  }));
