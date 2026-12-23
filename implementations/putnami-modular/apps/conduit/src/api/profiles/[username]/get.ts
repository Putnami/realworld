import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { userIdOf } from '../../../server/request';

export default endpoint()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.get(ctx.params['username'] as string, userIdOf(ctx)) }));
