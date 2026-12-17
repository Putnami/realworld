import { ArticleService } from 'articles';
import { apiEndpoint } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** POST /api/articles/:slug/favorite. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    const viewerId = ctx.deps.session.requireUser();
    return { article: await ctx.deps.articles.favorite(viewerId, ctx.params.slug) };
  });
