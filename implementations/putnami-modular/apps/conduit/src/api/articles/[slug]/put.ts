import { ArticleService } from 'articles';
import { apiEndpoint, jsonBody, wrapped } from '../../../lib/api';
import { Session } from '../../../lib/session';

/** PUT /api/articles/:slug. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    const viewerId = ctx.deps.session.requireUser();
    const input = wrapped(await jsonBody(ctx.req), 'article');
    return { article: await ctx.deps.articles.update(viewerId, ctx.params.slug, input) };
  });
