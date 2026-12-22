import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { signedInId } from '../../../http/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .csrfExempt()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.delete(signedInId(ctx), ctx.params.slug);
  });
