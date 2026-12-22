import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { userId } from '../../../lib/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.delete(userId(ctx), ctx.params.slug);
  });
