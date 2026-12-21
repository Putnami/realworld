import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';
import { viewerId } from '../../auth/viewer';
import { intParam } from '../../lib/input';

/** GET /api/articles: the latest articles, filtered by tag, author or favorited user. */
export default endpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(String),
    offset: Optional(String),
  })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const query = ctx.queryParams();
    return ctx.deps.articles.list(
      {
        tag: query.tag,
        author: query.author,
        favorited: query.favorited,
        limit: intParam(query.limit, 20),
        offset: intParam(query.offset, 0, Number.MAX_SAFE_INTEGER),
      },
      viewerId(ctx),
    );
  });
