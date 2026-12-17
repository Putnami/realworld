import { BookmarkService } from 'bookmarks';
import { apiEndpoint } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** POST /api/articles/:slug/bookmark. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const userId = ctx.deps.session.requireUser();
    return { bookmark: await ctx.deps.bookmarks.bookmark(userId, ctx.params.slug) };
  });
