import { endpoint } from '@putnami/application';
import { tokenOf, userIdOf } from '../../auth';
import { notFound } from '../../lib';
import { UserService } from '../../users';

/** The current user, with the token it authenticated with. */
export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.get(userIdOf(ctx.user) ?? 0);
    if (!user) throw notFound('user');
    return { user: ctx.deps.users.toAuthUser(user, tokenOf(ctx.req)) };
  });
