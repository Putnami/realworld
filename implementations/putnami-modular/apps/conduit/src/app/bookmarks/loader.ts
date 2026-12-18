import { Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { BookmarkService } from 'bookmarks';
import type { ArticleListData } from '../../lib/types';
import { listData, pageNumber, paging } from '../../server/lists';
import { requireViewerOrLogin } from '../../server/session';

export interface BookmarksData {
  list: ArticleListData;
  path: string;
}

export default loader()
  .query({ page: Optional(String) })
  .inject({ bookmarks: BookmarkService })
  .handle(async ({ bookmarks }, ctx): Promise<BookmarksData> => {
    const userId = requireViewerOrLogin(ctx);
    const page = pageNumber(ctx.queryParams().page);
    const url = new URL(ctx.req.url);
    return { list: listData(await bookmarks.list(userId, paging(page)), page), path: url.pathname + url.search };
  });
