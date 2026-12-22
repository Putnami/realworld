import { endpoint, Optional } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';
import { viewerOf } from '../../auth/viewer';
import { pageOf, paging } from '../../articles/paging';

export default endpoint()
  .query({ ...paging, tag: Optional(String), author: Optional(String), favorited: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const query = ctx.queryParams();
    return ctx.deps.articles.list(
      {
        ...pageOf(query),
        tag: query.tag ?? undefined,
        author: query.author ?? undefined,
        favorited: query.favorited ?? undefined,
      },
      viewerOf(ctx),
    );
  });
