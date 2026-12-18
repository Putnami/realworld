import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, viewerIdOf } from '../../../server/http';

/** A profile. */
export default apiEndpoint()
  .params({ username: String })
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ profile: await ctx.deps.conduit.profile(ctx.params.username, viewerIdOf(ctx.user)) }));
