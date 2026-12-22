import { endpoint } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';

export default endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ tags: await ctx.deps.articles.tags() }));
