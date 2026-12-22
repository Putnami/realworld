import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { userId } from '../../../../lib/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.unfavorite(userId(ctx), ctx.params.slug) }));
