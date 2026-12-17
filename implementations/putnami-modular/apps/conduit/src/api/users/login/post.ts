import { IdentityService } from 'identity';
import { apiEndpoint, jsonBody, wrapped } from '../../../lib/api';
import { presentUser } from '../../../lib/present';

/** POST /api/users/login. */
export default apiEndpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => presentUser(await ctx.deps.identity.login(wrapped(await jsonBody(ctx.req), 'user'))));
