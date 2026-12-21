import { endpoint } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';

/** GET /api/tags: the most used tags. */
export default endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ tags: await ctx.deps.articles.tags() }));
