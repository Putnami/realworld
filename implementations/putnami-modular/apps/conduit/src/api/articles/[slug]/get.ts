import { ArticleService } from 'articles';
import { apiEndpoint } from '../../../lib/api';
import { Session } from '../../../lib/session';

/** GET /api/articles/:slug. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.get(ctx.params.slug, ctx.deps.session.userId()) }));
