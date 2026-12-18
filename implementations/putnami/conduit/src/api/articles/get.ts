import { Int, Optional } from '@putnami/application';
import { ConduitService } from '../../server/conduit';
import { apiEndpoint, viewerIdOf } from '../../server/http';

/** List articles, filtered by tag, author or favoriting user. */
export default apiEndpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(Int),
    offset: Optional(Int),
  })
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => {
    const { tag, author, favorited, limit, offset } = ctx.queryParams();
    return ctx.deps.conduit.listArticles(
      { tag, author, favorited, limit: Math.min(Math.max(limit ?? 20, 1), 100), offset: Math.max(offset ?? 0, 0) },
      viewerIdOf(ctx.user),
    );
  });
