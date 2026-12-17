import { IdentityService } from 'identity';
import { apiEndpoint } from '../../lib/api';
import { Session } from '../../lib/session';
import { presentUser } from '../../lib/present';

/** GET /api/user: the current user. */
export default apiEndpoint()
  .inject({ session: Session, identity: IdentityService })
  .handle(async (ctx) => presentUser(await ctx.deps.identity.current(ctx.deps.session.requireUser())));
