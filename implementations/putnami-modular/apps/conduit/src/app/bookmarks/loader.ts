import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { BookmarkService } from 'bookmarks';
import { pageOf, window } from '../../lib/pages';

export default loader()
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx) => {
    const id = ctx.user?.sub;
    if (!id) throw redirect('/login');
    const page = pageOf(new URL(ctx.req.url).searchParams.get('page'));
    return { page, ...(await bookmarks.list(id, window(page))) };
  });
