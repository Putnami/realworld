import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { SearchService } from 'search';
import { PAGE_SIZE } from '../../components/ArticleList';
import { viewerId } from '../../http/request';
import { pageOf, type SearchData } from '../../web/pages';

export default loader()
  .query({ q: Optional(String), sort: Optional(String), page: Optional(Int) })
  .inject({ search: SearchService })
  .handle(async ({ search }, ctx): Promise<SearchData> => {
    const { q = '', sort: rawSort, page: rawPage } = ctx.queryParams();
    const viewer = viewerId(ctx);
    const sort = rawSort === 'popular' ? 'popular' : 'recent';
    const page = pageOf(rawPage);
    const list = await search.search({ q, sort, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
    return { ...list, page, q, sort, signedIn: viewer !== undefined };
  });
