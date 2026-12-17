import { Optional } from '@putnami/application';
import { ArticleService } from 'articles';
import { pageParam } from 'kernel';
import { apiEndpoint } from '../../lib/api';
import { Session } from '../../lib/session';
import { presentPage } from '../../lib/present';

/** GET /api/articles?tag=&author=&favorited=&limit=&offset= */
export default apiEndpoint()
  .query({
    tag: Optional(String),
    author: Optional(String),
    favorited: Optional(String),
    limit: Optional(String),
    offset: Optional(String),
  })
  .inject({ session: Session, articles: ArticleService })
  .handle(async (ctx) => {
    const query = ctx.queryParams();
    const page = await ctx.deps.articles.list(
      {
        tag: query.tag,
        author: query.author,
        favorited: query.favorited,
        limit: pageParam(query.limit, 20),
        offset: pageParam(query.offset, 0, Number.MAX_SAFE_INTEGER),
      },
      ctx.deps.session.userId(),
    );
    return presentPage(page);
  });
