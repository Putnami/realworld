import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf } from '../../../lib/api';

/** POST /api/users/login */
export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.login(await bodyOf(ctx.req, 'user'));
    return { user: ctx.deps.identity.authUser(user) };
  });
