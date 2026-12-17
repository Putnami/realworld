import { ProfileService } from 'profiles';
import { apiEndpoint } from '../../../lib/api';
import { Session } from '../../../lib/session';

/** GET /api/profiles/:username. */
export default apiEndpoint()
  .params({ username: String })
  .inject({ session: Session, profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.get(ctx.params.username, ctx.deps.session.userId()) }));
