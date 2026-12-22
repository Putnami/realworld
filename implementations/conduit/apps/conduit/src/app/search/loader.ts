import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { PAGE_SIZE } from '../../components/ArticleList';
import { viewerId } from '../../http/request';
import { isSearchSort, SearchService } from '../../search';
import { pageOf } from '../../web/pages';
import type { SearchPageData } from '../../web/search';

export default loader()
  .query({ q: Optional(String), sort: Optional(String), page: Optional(Int) })
  .inject({ search: SearchService })
  .handle(async ({ search }, ctx): Promise<SearchPageData> => {
    const { q = '', sort: rawSort = '', page: rawPage } = ctx.queryParams();
    const viewer = viewerId(ctx);
    const page = pageOf(rawPage);
    const sort = isSearchSort(rawSort) ? rawSort : 'recent';
    const list = await search.search({ q, sort, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
    return { ...list, q, sort, page, signedIn: viewer !== undefined };
  });
