import { Int, Optional } from '@putnami/application';
import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, userIdOf } from '../../../server/http';

/** The articles of the users the current user follows. */
export default apiEndpoint()
  .query({ limit: Optional(Int), offset: Optional(Int) })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => {
    const { limit, offset } = ctx.queryParams();
    const userId = userIdOf(ctx.user);
    return ctx.deps.conduit.listArticles(
      { feedOf: userId, limit: Math.min(Math.max(limit ?? 20, 1), 100), offset: Math.max(offset ?? 0, 0) },
      userId,
    );
  });
