import { endpoint } from '@putnami/application';
import { viewerId } from '../../../http/request';
import { ProfileService } from '../../../profiles';

export default endpoint()
  .params({ username: String })
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.profile(ctx.params.username, viewerId(ctx)) }));
