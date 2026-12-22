import { endpoint } from '@putnami/application';
import { signedInId } from '../../../../http/request';
import { ProfileService } from '../../../../profiles';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({ profile: await ctx.deps.profiles.follow(signedInId(ctx), ctx.params.username) }));
