import { Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { viewerId } from '../server/auth';
import { listData, pageNumber, paging } from '../server/lists';
import type { HomeData } from '../components/HomeView';

export default loader()
  .query({ feed: Optional(String), page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const q = ctx.queryParams();
    const viewer = viewerId(ctx);
    const following = q.feed === 'following';
    if (following && viewer === undefined) throw redirect('/login', 302);
    const page = pageNumber(q.page);
    const result =
      following && viewer !== undefined
        ? await articles.feed(viewer, paging(page))
        : await articles.list({}, paging(page), viewer);
    const url = new URL(ctx.req.url);
    return {
      list: listData(result, page),
      tags: await articles.tags(),
      feed: following ? 'following' : 'global',
      signedIn: viewer !== undefined,
      path: url.pathname + url.search,
    };
  });
