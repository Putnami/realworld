import { loader, Optional } from '@putnami/web';
import { ArticleService } from 'articles';
import { pageNumber } from '../../../lib/format';
import { loadHome } from '../../../server/home';

/** `/tag/:tag`: the articles with this tag. */
export default loader()
  .params({ tag: String })
  .query({ page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) =>
    loadHome(articles, ctx.user?.sub, { tab: 'tag', tag: ctx.params.tag, page: pageNumber(ctx.queryParams().page) }),
  );
