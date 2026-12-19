import { endpoint, json } from '@putnami/application';
import { ArticleService } from 'articles';
import { bodyOf, currentUserId } from '../../lib/api';

/** POST /api/articles */
export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const article = await ctx.deps.articles.create(currentUserId(ctx), await bodyOf(ctx.req, 'article'));
    return json({ article }, { status: 201 });
  });
