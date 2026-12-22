import { endpoint, UnauthorizedException } from '@putnami/application';
import { IdentityService } from 'identity';
import { userId } from '../../lib/request';

export default endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.current(userId(ctx));
    if (!user) throw new UnauthorizedException();
    return { user };
  });
