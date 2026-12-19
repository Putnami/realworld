import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf, currentUserId } from '../../lib/api';

/** PUT /api/user: updates the signed-in user. */
export default endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.update(currentUserId(ctx), await bodyOf(ctx.req, 'user'));
    return { user: ctx.deps.identity.authUser(user) };
  });
