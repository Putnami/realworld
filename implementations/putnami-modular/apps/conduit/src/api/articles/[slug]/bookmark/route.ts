import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { requireUserId } from '../../../../server/request';

export const POST = endpoint()
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ({
    bookmark: await ctx.deps.bookmarks.add(requireUserId(ctx), ctx.params['slug'] as string),
  }));

export const DELETE = endpoint()
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    await ctx.deps.bookmarks.remove(requireUserId(ctx), ctx.params['slug'] as string);
  });
