import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { userId } from '../../../../lib/request';

export default endpoint()
  .params({ username: String })
  .secure()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.unfollow(userId(ctx), ctx.params.username) }));
