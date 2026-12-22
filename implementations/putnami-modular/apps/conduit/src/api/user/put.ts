import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf, userId } from '../../lib/request';

export default endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => ({ user: await ctx.deps.identity.update(userId(ctx), await bodyOf(ctx, 'user')) }));
