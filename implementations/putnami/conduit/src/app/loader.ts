import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../articles';
import { userIdOf } from '../auth';
import { PAGE_SIZE } from '../ui';

/** The home feed: the global feed, or the feed of the followed authors with `?feed=following`. */
export default loader()
  .query({ feed: Optional(String), page: Optional(Int) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const { feed, page: requested } = ctx.queryParams();
    const viewer = userIdOf(ctx.user);
    if (feed === 'following' && viewer === undefined) return redirect('/login', 303);
    const page = Math.max(requested ?? 1, 1);
    const following = feed === 'following' && viewer !== undefined;
    const filters = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, ...(following ? { feedOf: viewer } : {}) };
    const [list, tags] = await Promise.all([articles.list(filters, viewer), articles.tags()]);
    return { ...list, tags, page, feed: following ? 'following' : 'global', signedIn: viewer !== undefined };
  });
