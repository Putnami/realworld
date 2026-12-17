import { BookmarkService } from 'bookmarks';
import { apiEndpoint } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** DELETE /api/articles/:slug/bookmark: 204, also when the article was not bookmarked. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, bookmarks: BookmarkService })
  .handle(async (ctx) => {
    await ctx.deps.bookmarks.unbookmark(ctx.deps.session.requireUser(), ctx.params.slug);
  });
