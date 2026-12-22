import { endpoint } from '@putnami/application';
import { requireViewer } from '../../auth/viewer';
import { UserService } from '../../users/users.service';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.current(requireViewer(ctx));
    return { user: ctx.deps.users.toCurrentUser(user) };
  });
