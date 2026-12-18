import { ConduitService } from '../../server/conduit';
import { apiEndpoint, envelope, userIdOf } from '../../server/http';

/** Update the current user. */
export default apiEndpoint()
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({
    user: await ctx.deps.conduit.updateUser(userIdOf(ctx.user), envelope(await ctx.body(), 'user')),
  }));
