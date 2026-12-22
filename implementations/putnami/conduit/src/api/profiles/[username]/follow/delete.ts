import { endpoint } from '@putnami/application';
import { requireViewer } from '../../../../auth/viewer';
import { UserService } from '../../../../users/users.service';

export default endpoint()
  .secure()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.follow(requireViewer(ctx), ctx.params.username, false) }));
