import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { pageOf } from 'kernel';
import { intOf, queryOf, requireUserId } from '../../../server/request';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = queryOf(ctx);
    return ctx.deps.articles.feed(requireUserId(ctx), pageOf(intOf(q.get('limit')), intOf(q.get('offset'))));
  });
