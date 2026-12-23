import { endpoint } from '@putnami/application';
import { section } from '../../../lib';
import { UserService } from '../../../users';

/** Login: answers the user and a fresh token, or 401 on wrong credentials. */
export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.login(await section(ctx.body(), 'user'));
    return { user: ctx.deps.users.toAuthUser(user) };
  });
