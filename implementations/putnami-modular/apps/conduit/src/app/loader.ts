import { redirect } from '@putnami/application';
import { loader, Optional } from '@putnami/web';
import { ArticleService } from 'articles';
import { pageNumber } from '../lib/format';
import { loadHome } from '../server/home';

/** `/`: the global feed, or the signed-in user's feed with `?feed=following`. */
export default loader()
  .query({ feed: Optional(String), page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const { feed, page } = ctx.queryParams();
    const viewerId = ctx.user?.sub;
    if (feed === 'following' && !viewerId) return redirect('/login', 302);
    return loadHome(articles, viewerId, { tab: feed === 'following' ? 'following' : 'global', page: pageNumber(page) });
  });
