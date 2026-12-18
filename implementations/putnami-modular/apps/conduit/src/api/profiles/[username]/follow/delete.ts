import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { requireViewer } from '../../../../server/auth';

export default endpoint()
  .params({ username: String })
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.unfollow(requireViewer(ctx), ctx.params.username) }));
