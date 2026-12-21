import { endpoint } from '@putnami/application';
import { viewerId } from '../../../../auth/viewer';
import { UserService } from '../../../../users/users.service';

/** POST /api/profiles/:username/follow */
export default endpoint()
  .params({ username: String })
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.follow(viewerId(ctx) ?? '', ctx.params.username, true) }));
