import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from 'articles';
import { currentUserId, intParam } from '../../../lib/api';

/** GET /api/articles/feed?limit=&offset= */
export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = ctx.queryParams();
    return ctx.deps.articles.feed(currentUserId(ctx), intParam(q.limit), intParam(q.offset));
  });
