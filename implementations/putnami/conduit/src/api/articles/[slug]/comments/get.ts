import { ConduitService } from '../../../../server/conduit';
import { apiEndpoint, viewerIdOf } from '../../../../server/http';

/** The comments of an article. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ comments: await ctx.deps.conduit.comments(ctx.params.slug, viewerIdOf(ctx.user)) }));
