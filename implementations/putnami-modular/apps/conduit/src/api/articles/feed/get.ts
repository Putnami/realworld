import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { numberParam, searchOf, userId } from '../../../lib/request';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = searchOf(ctx);
    return ctx.deps.articles.feed(userId(ctx), {
      limit: numberParam(q.get('limit')),
      offset: numberParam(q.get('offset')),
    });
  });
