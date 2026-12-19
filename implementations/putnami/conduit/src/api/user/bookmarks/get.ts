import { endpoint, Optional } from '@putnami/application';
import { requireViewer } from '../../../auth/current';
import { BookmarkService } from '../../../bookmarks/bookmarks.service';

export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ctx.deps.bookmarks.list(requireViewer(ctx), ctx.queryParams()));
