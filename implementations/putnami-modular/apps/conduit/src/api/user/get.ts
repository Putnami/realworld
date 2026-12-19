import { endpoint } from '@putnami/application';
import { conduitError, IdentityService } from 'identity';
import { currentUserId } from '../../lib/api';

/** GET /api/user: the signed-in user. */
export default endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.get(currentUserId(ctx));
    if (!user) throw conduitError(401, 'token', 'is invalid');
    return { user: ctx.deps.identity.authUser(user) };
  });
