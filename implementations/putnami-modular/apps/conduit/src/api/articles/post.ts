import { json } from '@putnami/application';
import { ArticleService } from 'articles';
import { apiEndpoint, jsonBody, wrapped } from '../../lib/api';
import { Session } from '../../lib/session';

/** POST /api/articles. */
export default apiEndpoint()
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    const authorId = ctx.deps.session.requireUser();
    const article = await ctx.deps.articles.create(authorId, wrapped(await jsonBody(ctx.req), 'article'));
    return json({ article }, { status: 201 });
  });
