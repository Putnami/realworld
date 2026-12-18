import { endpoint, HttpException } from '@putnami/application';
import { IdentityService } from 'identity';
import { requireViewer } from '../../server/auth';
import { userJson } from '../../server/present';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const session = await ctx.deps.identity.current(requireViewer(ctx));
    if (!session) throw new HttpException({ errors: { token: ['is invalid'] } }, 401);
    return userJson(session);
  });
