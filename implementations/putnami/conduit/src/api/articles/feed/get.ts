import { endpoint } from '@putnami/application';
import { listArticles } from '../../../server/articles';
import { optionalInt, userId } from '../../../server/http';

/** GET /api/articles/feed: articles of the authors the user follows. */
export default endpoint()
  .handle(async (ctx) => {
    const query = new URL(ctx.req.url).searchParams;
    return listArticles(
      { feed: true, limit: optionalInt(query.get('limit')), offset: optionalInt(query.get('offset')) },
      userId(ctx),
    );
  });
