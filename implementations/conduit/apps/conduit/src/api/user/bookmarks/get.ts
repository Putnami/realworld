import { endpoint, Int, Optional } from '@putnami/application';
import { BookmarkService } from '../../../bookmarks';
import { signedInId } from '../../../http/request';

export default endpoint()
  .query({ limit: Optional(Int), offset: Optional(Int) })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => ctx.deps.bookmarks.list(signedInId(ctx), ctx.queryParams()));
