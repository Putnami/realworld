import { endpoint } from '@putnami/application';
import { userIdOf } from '../../../auth';
import { UserService } from '../../../users';

export default endpoint()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.profile(ctx.params.username, userIdOf(ctx.user)) }));
