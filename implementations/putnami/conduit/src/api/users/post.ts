import { endpoint, json } from '@putnami/application';
import { UserService } from '../../users/users.service';

export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ user?: Record<string, unknown> }>();
    return json({ user: await ctx.deps.users.register(body?.user ?? {}) }, { status: 201 });
  });
