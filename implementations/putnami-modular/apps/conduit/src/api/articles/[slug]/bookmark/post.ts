import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { currentUserId } from '../../../../lib/api';

/** POST /api/articles/:slug/bookmark */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ({ bookmark: await ctx.deps.bookmarks.add(currentUserId(ctx), ctx.params.slug) }));
