import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf } from '../../../lib/request';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => ({ user: await ctx.deps.identity.login(await bodyOf(ctx, 'user')) }));
