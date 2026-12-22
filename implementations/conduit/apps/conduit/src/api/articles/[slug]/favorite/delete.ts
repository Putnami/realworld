import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../../articles';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .csrfExempt()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.unfavorite(signedInId(ctx), ctx.params.slug) }));
