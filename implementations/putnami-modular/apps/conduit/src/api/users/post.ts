import { endpoint, json } from '@putnami/application';
import { IdentityService } from 'identity';
import { envelope, userJson } from '../../server/present';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const session = await ctx.deps.identity.register(envelope(await ctx.body(), 'user'));
    return json(userJson(session), { status: 201 });
  });
