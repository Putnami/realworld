import { endpoint } from '@putnami/application';
import { UserService } from '../../../users/users.service';

export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ user?: Record<string, unknown> }>();
    return { user: await ctx.deps.users.login(body?.user ?? {}) };
  });
