import { IdentityService } from 'identity';
import { apiEndpoint, jsonBody, wrapped } from '../../lib/api';
import { Session } from '../../lib/session';
import { presentUser } from '../../lib/present';

/** PUT /api/user: update the current user's settings. */
export default apiEndpoint()
  .inject({ session: Session, identity: IdentityService })
  .handle(async (ctx) => {
    const userId = ctx.deps.session.requireUser();
    return presentUser(await ctx.deps.identity.update(userId, wrapped(await jsonBody(ctx.req), 'user')));
  });
