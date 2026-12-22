import { endpoint, UnauthorizedException } from '@putnami/application';
import { UserService } from 'identity';
import { signedInId } from '../../http/request';

export default endpoint()
  .secure()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const user = await ctx.deps.users.current(signedInId(ctx));
    if (!user) throw new UnauthorizedException();
    return { user };
  });
