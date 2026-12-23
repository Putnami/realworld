import { endpoint, json } from '@putnami/application';
import { section } from '../../lib';
import { UserService } from '../../users';

/** Registration: answers 201 with the user and its token. */
export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.register(await section(ctx.body(), 'user'));
    return json({ user: ctx.deps.users.toAuthUser(user) }, { status: 201 });
  });
