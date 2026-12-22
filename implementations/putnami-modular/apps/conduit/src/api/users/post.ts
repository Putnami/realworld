import { endpoint, json } from '@putnami/application';
import { IdentityService } from 'identity';
import { bodyOf } from '../../lib/request';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => json({ user: await ctx.deps.identity.register(await bodyOf(ctx, 'user')) }, { status: 201 }));
