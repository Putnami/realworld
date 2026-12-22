import { endpoint, UnauthorizedException } from '@putnami/application';
import { signedInId } from '../../http/request';
import { UserService } from '../../identity';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.current(signedInId(ctx));
    if (!user) throw new UnauthorizedException();
    return { user };
  });
