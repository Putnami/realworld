import { endpoint } from '@putnami/application';
import { signedInId } from '../../../../http/request';
import { ProfileService } from '../../../../profiles';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.unfollow(signedInId(ctx), ctx.params.username) }));
