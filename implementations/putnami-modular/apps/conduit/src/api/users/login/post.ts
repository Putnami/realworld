import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { envelope, userJson } from '../../../server/present';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => userJson(await ctx.deps.identity.login(envelope(await ctx.body(), 'user'))));
