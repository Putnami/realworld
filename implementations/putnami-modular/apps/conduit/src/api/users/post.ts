import { endpoint, json } from '@putnami/application';
import { IdentityService, type Registration } from 'identity';
import { wrapped } from '../../server/request';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const input = await wrapped<Registration>(ctx, 'user');
    return json({ user: await ctx.deps.identity.register(input) }, { status: 201 });
  });
