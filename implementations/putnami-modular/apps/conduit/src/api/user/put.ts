import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { requireViewer } from '../../server/auth';
import { envelope, userJson } from '../../server/present';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const userId = requireViewer(ctx);
    return userJson(await ctx.deps.identity.update(userId, envelope(await ctx.body(), 'user')));
  });
