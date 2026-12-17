import { ProfileService } from 'profiles';
import { apiEndpoint } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** DELETE /api/profiles/:username/follow. */
export default apiEndpoint()
  .params({ username: String })
  .inject({ session: Session, profiles: ProfileService })
  .handle(async (ctx) => {
    const viewerId = ctx.deps.session.requireUser();
    return { profile: await ctx.deps.profiles.unfollow(viewerId, ctx.params.username) };
  });
