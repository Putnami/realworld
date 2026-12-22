import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { userId } from '../../../../lib/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    await ctx.deps.bookmarks.remove(userId(ctx), ctx.params.slug);
  });
