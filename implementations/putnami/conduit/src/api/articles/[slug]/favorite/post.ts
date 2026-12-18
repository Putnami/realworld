import { endpoint } from '@putnami/application';
import { setFavorite } from '../../../../server/articles';
import { userId } from '../../../../server/http';

/** POST /api/articles/:slug/favorite */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ article: await setFavorite(userId(ctx), ctx.params.slug, true) }));
