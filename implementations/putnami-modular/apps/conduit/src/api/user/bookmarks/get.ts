import { endpoint, Optional } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { currentUserId, intParam } from '../../../lib/api';

/** GET /api/user/bookmarks?limit=&offset= */
export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const q = ctx.queryParams();
    return ctx.deps.bookmarks.list(currentUserId(ctx), intParam(q.limit), intParam(q.offset));
  });
