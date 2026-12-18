import { ConduitService } from '../../../../server/conduit';
import { apiEndpoint, userIdOf } from '../../../../server/http';

/** Unfollow a user. */
export default apiEndpoint()
  .params({ username: String })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({
    profile: await ctx.deps.conduit.follow(ctx.params.username, userIdOf(ctx.user), false),
  }));
