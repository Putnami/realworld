import { redirect } from '@putnami/application';
import { Optional } from '@putnami/database';
import { loader } from '@putnami/web';
import { ArticleService } from '../articles/articles.service';
import { viewerId } from '../auth/viewer';
import { PAGE_SIZE } from '../ui/article-preview';
import type { HomeData } from '../ui/home';

/** `/` is the global feed, `/?feed=following` the viewer's feed; `?page=N` pages either. */
export default loader()
  .query({ feed: Optional(String), page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const { feed, page: pageParam } = ctx.queryParams();
    const viewer = viewerId(ctx);
    const following = feed === 'following';
    if (following && !viewer) redirect('/login', 303);
    const page = Math.max(1, Number.parseInt(pageParam ?? '1', 10) || 1);
    const [list, tags] = await Promise.all([
      articles.list({ feed: following, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer),
      articles.tags(),
    ]);
    return { tab: following ? 'following' : 'global', page, list, tags, signedIn: viewer !== null };
  });
