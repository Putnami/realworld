import { endpoint } from '@putnami/application';
import { viewerId } from '../../auth/viewer';
import { UserService } from '../../users/users.service';

/** GET /api/user: the signed-in user. */
export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.require(viewerId(ctx) ?? '');
    return { user: ctx.deps.users.toAuthUser(user) };
  });
