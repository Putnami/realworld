import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import type { ArticlePage } from '../../articles';
import { PAGE_SIZE } from '../../components/ArticleList';
import { viewerId } from '../../http/request';
import { SearchService } from '../../search';
import { pageOf } from '../../web/pages';

export interface SearchData extends ArticlePage {
  q: string;
  sort: 'recent' | 'popular';
  page: number;
  signedIn: boolean;
}

export default loader()
  .query({ q: Optional(String), sort: Optional(String), page: Optional(Int) })
  .inject({ search: SearchService })
  .handle(async ({ search }, ctx): Promise<SearchData> => {
    const { q = '', sort: rawSort, page: rawPage } = ctx.queryParams();
    const viewer = viewerId(ctx);
    const page = pageOf(rawPage);
    const sort = rawSort === 'popular' ? 'popular' : 'recent';
    const list = await search.articlesMatching({ q, sort, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
    return { ...list, q, sort, page, signedIn: viewer !== undefined };
  });
