import { endpoint, Int, Optional } from '@putnami/application';
import { ArticleService } from '../../articles';
import { viewerId } from '../../http/request';

export default endpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(Int),
    offset: Optional(Int),
  })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ctx.deps.articles.list(ctx.queryParams(), viewerId(ctx)));
