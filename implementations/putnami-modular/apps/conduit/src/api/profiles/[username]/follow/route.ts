import { endpoint } from '@putnami/application';
import { ProfileService } from 'profiles';
import { requireUserId } from '../../../../server/request';

export const POST = endpoint()
  .secure()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({
    profile: await ctx.deps.profiles.follow(requireUserId(ctx), ctx.params['username'] as string),
  }));

export const DELETE = endpoint()
  .secure()
  .inject({ profiles: ProfileService })
  .handle(async (ctx) => ({
    profile: await ctx.deps.profiles.unfollow(requireUserId(ctx), ctx.params['username'] as string),
  }));
