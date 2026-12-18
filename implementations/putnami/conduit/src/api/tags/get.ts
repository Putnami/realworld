import { ConduitService } from '../../server/conduit';
import { apiEndpoint } from '../../server/http';

/** The popular tags. */
export default apiEndpoint()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ tags: await ctx.deps.conduit.tags() }));
