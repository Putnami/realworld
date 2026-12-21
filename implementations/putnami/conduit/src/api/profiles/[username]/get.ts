import { endpoint } from '@putnami/application';
import { viewerId } from '../../../auth/viewer';
import { UserService } from '../../../users/users.service';

/** GET /api/profiles/:username */
export default endpoint()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.profile(ctx.params.username, viewerId(ctx)) }));
