import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { currentUserId } from '../../../../lib/api';

/** DELETE /api/articles/:slug/bookmark */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    await ctx.deps.bookmarks.remove(currentUserId(ctx), ctx.params.slug);
  });
