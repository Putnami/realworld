import { endpoint } from '@putnami/application';
import { currentUserId } from '../../server/auth';
import { listArticles } from '../../server/conduit';
import { intParam } from '../../server/http';

export default endpoint().handle(async (ctx) => {
  const query = new URL(ctx.req.url).searchParams;
  return listArticles(
    {
      tag: query.get('tag') ?? undefined,
      author: query.get('author') ?? undefined,
      favorited: query.get('favorited') ?? undefined,
      limit: intParam(query.get('limit')),
      offset: intParam(query.get('offset')),
    },
    currentUserId(ctx),
  );
});
