import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { BookmarkService } from 'bookmarks';
import { pageOf } from 'kernel';
import { PAGE_SIZE } from '../../lib/format';
import { intOf, queryOf, userIdOf } from '../../server/request';

export default loader()
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx) => {
    const userId = userIdOf(ctx);
    if (!userId) throw redirect('/login', 302);
    const page = Math.max(1, Math.floor(intOf(queryOf(ctx).get('page')) ?? 1));
    return { ...(await bookmarks.list(userId, pageOf(PAGE_SIZE, (page - 1) * PAGE_SIZE))), page };
  });
