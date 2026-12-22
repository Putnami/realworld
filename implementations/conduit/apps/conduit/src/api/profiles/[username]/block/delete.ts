import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => {
    await ctx.deps.profiles.unblock(signedInId(ctx), ctx.params.username);
  });
