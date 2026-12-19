import { endpoint } from '@putnami/application';
import { requireViewer } from '../../auth/current';
import { UserService } from '../../users/users.service';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ user?: Record<string, unknown> }>();
    return { user: await ctx.deps.users.update(requireViewer(ctx), body?.user ?? {}) };
  });
