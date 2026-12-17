import { ArticleService } from 'articles';
import { apiEndpoint } from '../../lib/api';

/** GET /api/tags. */
export default apiEndpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ tags: await ctx.deps.articles.tags() }));
