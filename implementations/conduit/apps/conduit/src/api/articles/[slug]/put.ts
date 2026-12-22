import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { bodyPart, signedInId } from '../../../http/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .csrfExempt()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({
    article: await ctx.deps.articles.update(signedInId(ctx), ctx.params.slug, await bodyPart(ctx, 'article')),
  }));
