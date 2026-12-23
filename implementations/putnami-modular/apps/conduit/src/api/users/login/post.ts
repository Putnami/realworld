import { endpoint } from '@putnami/application';
import { IdentityService } from 'identity';
import { wrapped } from '../../../server/request';

export default endpoint()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const input = await wrapped<{ email: string; password: string }>(ctx, 'user');
    return { user: await ctx.deps.identity.login(input.email, input.password) };
  });
