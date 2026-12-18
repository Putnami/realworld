import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, viewerIdOf } from '../../../server/http';

/** One article. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ article: await ctx.deps.conduit.getArticle(ctx.params.slug, viewerIdOf(ctx.user)) }));
