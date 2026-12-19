import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from 'articles';
import { intParam, viewerId } from '../../lib/api';

/** GET /api/articles?tag=&author=&favorited=&limit=&offset= */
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
    const q = ctx.queryParams();
    return ctx.deps.articles.list(
      {
        ...(q.tag ? { tag: q.tag } : {}),
        ...(q.author ? { author: q.author } : {}),
        ...(q.favorited ? { favorited: q.favorited } : {}),
        limit: intParam(q.limit),
        offset: intParam(q.offset),
      },
      viewerId(ctx),
    );
  });
