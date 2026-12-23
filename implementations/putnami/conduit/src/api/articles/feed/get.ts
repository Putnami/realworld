import { endpoint, Int, Optional } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';

/** The articles of the authors the current user follows. */
export default endpoint()
  .query({ limit: Optional(Int), offset: Optional(Int) })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const viewer = userIdOf(ctx.user) ?? 0;
    return ctx.deps.articles.list({ ...ctx.queryParams(), feedOf: viewer }, viewer);
  });
