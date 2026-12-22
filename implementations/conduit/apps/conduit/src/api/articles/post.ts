import { endpoint, json } from '@putnami/application';
import { ArticleService } from '../../articles';
import { bodyPart, signedInId } from '../../http/request';

export default endpoint()
  .secure()
  .csrfExempt()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const article = await ctx.deps.articles.create(signedInId(ctx), await bodyPart(ctx, 'article'));
    return json({ article }, { status: 201 });
  });
