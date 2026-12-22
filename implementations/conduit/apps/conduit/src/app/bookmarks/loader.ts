import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import type { ArticlePage } from '../../articles';
import { BookmarkService } from '../../bookmarks';
import { PAGE_SIZE } from '../../components/ArticleList';
import { viewerId } from '../../http/request';
import { pageOf } from '../../web/pages';

export default loader()
  .query({ page: Optional(Int) })
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx): Promise<ArticlePage & { page: number }> => {
    const id = viewerId(ctx);
    if (!id) throw redirect('/login');
    const page = pageOf(ctx.queryParams().page);
    return { ...(await bookmarks.list(id, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE })), page };
  });
