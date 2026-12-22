import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ block: await ctx.deps.profiles.block(signedInId(ctx), ctx.params.username) }));
