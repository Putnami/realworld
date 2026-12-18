import { Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { viewerId } from '../../../server/auth';
import { listData, pageNumber, paging } from '../../../server/lists';
import type { HomeData } from '../../../components/HomeView';

export default loader()
  .params({ tag: String })
  .query({ page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const viewer = viewerId(ctx);
    const page = pageNumber(ctx.queryParams().page);
    const tag = ctx.params.tag;
    const url = new URL(ctx.req.url);
    return {
      list: listData(await articles.list({ tag }, paging(page), viewer), page),
      tags: await articles.tags(),
      feed: 'tag',
      tag,
      signedIn: viewer !== undefined,
      path: url.pathname + url.search,
    };
  });
