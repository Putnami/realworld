import { endpoint } from '@putnami/application';
import { requireViewer } from '../../../../auth/current';
import { BookmarkService } from '../../../../bookmarks/bookmarks.service';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ({ bookmark: await ctx.deps.bookmarks.add(ctx.params.slug, requireViewer(ctx)) }));
