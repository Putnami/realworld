import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from 'articles';
import { pageRequest } from 'kernel';
import { viewerId } from '../../server/auth';

export default endpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(String),
    offset: Optional(String),
  })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = ctx.queryParams();
    const page = await ctx.deps.articles.list(
      { tag: q.tag, author: q.author, favorited: q.favorited },
      pageRequest(q.limit, q.offset),
      viewerId(ctx),
    );
    return { articles: page.items, articlesCount: page.total };
  });
