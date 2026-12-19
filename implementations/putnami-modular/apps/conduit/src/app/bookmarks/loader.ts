import { redirect } from '@putnami/application';
import { loader, Optional } from '@putnami/web';
import { BookmarkService } from 'bookmarks';
import { PAGE_SIZE, pageNumber } from '../../lib/format';

/** The signed-in user's bookmarks, newest first. */
export default loader()
  .query({ page: Optional(String) })
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx) => {
    const userId = ctx.user?.sub;
    if (!userId) return redirect('/login', 302);
    const page = pageNumber(ctx.queryParams().page);
    return { ...(await bookmarks.list(userId, PAGE_SIZE, (page - 1) * PAGE_SIZE)), page };
  });
