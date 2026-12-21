import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/viewer';
import { intParam } from '../../../lib/input';

/** GET /api/articles/feed: the articles of the users the viewer follows. */
export default endpoint()
  .query({ limit: Optional(String), offset: Optional(String) })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const query = ctx.queryParams();
    return ctx.deps.articles.list(
      { feed: true, limit: intParam(query.limit, 20), offset: intParam(query.offset, 0, Number.MAX_SAFE_INTEGER) },
      viewerId(ctx),
    );
  });
