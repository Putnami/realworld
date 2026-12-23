import { endpoint } from '@putnami/application';
import { userIdOf } from '../../../../auth';
import { UserService } from '../../../../users';

export default endpoint()
  .params({ username: String })
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => ({
    profile: await ctx.deps.users.follow(ctx.params.username, userIdOf(ctx.user) ?? 0, false),
  }));
