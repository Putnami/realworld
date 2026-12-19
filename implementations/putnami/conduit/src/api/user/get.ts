import { endpoint } from '@putnami/application';
import { requireViewer } from '../../auth/current';
import { UserService } from '../../users/users.service';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const users = ctx.deps.users;
    return { user: users.toUser(await users.current(requireViewer(ctx))) };
  });
