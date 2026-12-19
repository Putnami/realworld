import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';

/** GET /api/tags */
export default endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ tags: await ctx.deps.articles.allTags() }));
