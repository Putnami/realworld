import { endpoint } from '@putnami/application';
import { requireViewer } from '../../../../auth/current';
import { UserService } from '../../../../users/users.service';

export default endpoint()
  .params({ username: String })
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => ({ profile: await ctx.deps.users.follow(requireViewer(ctx), ctx.params.username, false) }));
