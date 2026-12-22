import { endpoint, Int, Optional } from '@putnami/application';
import { ArticleService } from '../../../articles';
import { signedInId } from '../../../http/request';

export default endpoint()
  .query({ limit: Optional(Int), offset: Optional(Int) })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ctx.deps.articles.feed(signedInId(ctx), ctx.queryParams()));
