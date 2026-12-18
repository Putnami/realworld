import { ConduitService } from '../../server/conduit';
import { apiEndpoint, userIdOf } from '../../server/http';

/** The current user. */
export default apiEndpoint()
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ user: await ctx.deps.conduit.currentUser(userIdOf(ctx.user)) }));
