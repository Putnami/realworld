import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { requireViewer } from '../../../../server/auth';

export default endpoint()
  .params({ slug: String })
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ({ bookmark: await ctx.deps.bookmarks.add(requireViewer(ctx), ctx.params.slug) }));
