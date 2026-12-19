import { Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../auth/current';
import { BookmarkService } from '../../bookmarks/bookmarks.service';
import { PAGE_SIZE } from '../../ui/format';

export default loader()
  .query({ page: Optional(String) })
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx) => {
    const id = viewerId(ctx);
    if (id === undefined) throw redirect('/login');
    const n = Number(ctx.queryParams().page);
    const page = Number.isInteger(n) && n > 0 ? n : 1;
    const { articles, articlesCount } = await bookmarks.list(id, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
    return { articles, articlesCount, page };
  });
