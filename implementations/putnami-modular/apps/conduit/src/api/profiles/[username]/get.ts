import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { viewerId } from '../../../lib/request';

export default endpoint()
  .params({ username: String })
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.get(ctx.params.username, viewerId(ctx)) }));
