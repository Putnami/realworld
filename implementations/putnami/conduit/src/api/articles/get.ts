import { endpoint, Optional } from '@putnami/application';
import { viewerId } from '../../auth/current';
import { ArticleService } from '../../articles/articles.service';

export default endpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(String),
    offset: Optional(String),
  })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ctx.deps.articles.list(ctx.queryParams(), viewerId(ctx)));
