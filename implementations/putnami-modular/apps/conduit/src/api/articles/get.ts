import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { numberParam, searchOf, viewerId } from '../../lib/request';

export default endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = searchOf(ctx);
    return ctx.deps.articles.list(
      {
        tag: q.get('tag') ?? undefined,
        author: q.get('author') ?? undefined,
        favorited: q.get('favorited') ?? undefined,
        limit: numberParam(q.get('limit')),
        offset: numberParam(q.get('offset')),
      },
      viewerId(ctx),
    );
  });
