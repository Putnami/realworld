import { endpoint, json } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf } from '../../lib/api';

/** POST /api/users: registration. */
export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.register(await bodyOf(ctx.req, 'user'));
    return json({ user: ctx.deps.identity.authUser(user) }, { status: 201 });
  });
