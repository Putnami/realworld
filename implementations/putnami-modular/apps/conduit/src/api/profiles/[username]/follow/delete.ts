import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { currentUserId } from '../../../../lib/api';

/** DELETE /api/profiles/:username/follow */
export default endpoint()
  .params({ username: String })
  .secure()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.unfollow(currentUserId(ctx), ctx.params.username) }));
