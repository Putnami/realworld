import { endpoint } from '@putnami/application';
import { viewerOf } from '../../../auth/viewer';
import { UserService } from '../../../users/users.service';

export default endpoint()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.profile(ctx.params.username, viewerOf(ctx)) }));
