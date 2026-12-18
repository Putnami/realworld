import { endpoint, Optional } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { pageRequest } from 'kernel';
import { requireViewer } from '../../../server/auth';

export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const userId = requireViewer(ctx);
    const q = ctx.queryParams();
    const page = await ctx.deps.bookmarks.list(userId, pageRequest(q.limit, q.offset));
    return { articles: page.items, articlesCount: page.total };
  });
