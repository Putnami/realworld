import { ArticleService } from 'articles';
import { apiEndpoint } from '../../../lib/api';
import { Session } from '../../../lib/session';

/** DELETE /api/articles/:slug: 204. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.delete(ctx.deps.session.requireUser(), ctx.params.slug);
  });
