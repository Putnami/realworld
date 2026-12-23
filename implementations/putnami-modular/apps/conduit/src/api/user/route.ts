import { endpoint, UnauthorizedException } from '@putnami/application';
import { IdentityService, type UserChanges } from 'identity';
import { requireUserId, wrapped } from '../../server/request';

export const GET = endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const user = await ctx.deps.identity.current(requireUserId(ctx));
    if (!user) throw new UnauthorizedException();
    return { user };
  });

export const PUT = endpoint()
  .secure()
  .inject({ identity: IdentityService })
  .handle(async (ctx) => {
    const changes = await wrapped<UserChanges>(ctx, 'user');
    return { user: await ctx.deps.identity.update(requireUserId(ctx), changes) };
  });
