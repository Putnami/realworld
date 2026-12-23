import { endpoint } from '@putnami/application';
import { tokenOf, userIdOf } from '../../auth';
import { section } from '../../lib';
import { UserService } from '../../users';

/** Updates the current user: any of email, username, password, bio, image. */
export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.update(userIdOf(ctx.user) ?? 0, await section(ctx.body(), 'user'));
    return { user: ctx.deps.users.toAuthUser(user, tokenOf(ctx.req)) };
  });
