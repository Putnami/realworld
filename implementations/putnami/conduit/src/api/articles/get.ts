import { endpoint } from '@putnami/application';
import { listArticles } from '../../server/articles';
import { optionalInt, viewerId } from '../../server/http';

/** GET /api/articles?tag&author&favorited&limit&offset */
export default endpoint().handle(async (ctx) => {
  const query = new URL(ctx.req.url).searchParams;
  return listArticles(
    {
      tag: query.get('tag') ?? undefined,
      author: query.get('author') ?? undefined,
      favorited: query.get('favorited') ?? undefined,
      limit: optionalInt(query.get('limit')),
      offset: optionalInt(query.get('offset')),
    },
    viewerId(ctx),
  );
});
