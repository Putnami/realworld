import { json } from '@putnami/application';
import { IdentityService } from 'identity';
import { apiEndpoint, jsonBody, wrapped } from '../../lib/api';
import { presentUser } from '../../lib/present';

/** POST /api/users: register. */
export default apiEndpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.register(wrapped(await jsonBody(ctx.req), 'user'));
    return json(presentUser(user), { status: 201 });
  });
