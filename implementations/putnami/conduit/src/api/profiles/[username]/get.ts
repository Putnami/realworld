import { endpoint } from '@putnami/application';
import { viewerId } from '../../../auth/current';
import { UserService } from '../../../users/users.service';

export default endpoint()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.profile(ctx.params.username, viewerId(ctx)) }));
