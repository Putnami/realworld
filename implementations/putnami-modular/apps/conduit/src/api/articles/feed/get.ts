import { Optional } from '@putnami/application';
import { ArticleService } from 'articles';
import { pageParam } from 'kernel';
import { apiEndpoint } from '../../../lib/api';
import { Session } from '../../../lib/session';
import { presentPage } from '../../../lib/present';

/** GET /api/articles/feed?limit=&offset= */
export default apiEndpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    const viewerId = ctx.deps.session.requireUser();
    const query = ctx.queryParams();
    const page = await ctx.deps.articles.feed(viewerId, {
      limit: pageParam(query.limit, 20),
      offset: pageParam(query.offset, 0, Number.MAX_SAFE_INTEGER),
    });
    return presentPage(page);
  });
