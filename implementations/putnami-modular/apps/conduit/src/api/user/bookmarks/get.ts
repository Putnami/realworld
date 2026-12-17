import { Optional } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { pageParam } from 'kernel';
import { apiEndpoint } from '../../../lib/api';
import { presentPage } from '../../../lib/present';
import { Session } from '../../../lib/session';

/** GET /api/user/bookmarks?limit=&offset=: the signed-in user's bookmarked articles, newest bookmark first. */
export default apiEndpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .inject({ session: Session, bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const userId = ctx.deps.session.requireUser();
    const query = ctx.queryParams();
    const page = await ctx.deps.bookmarks.list(userId, {
      limit: pageParam(query.limit, 20),
      offset: pageParam(query.offset, 0, Number.MAX_SAFE_INTEGER),
    });
    return presentPage(page);
  });
