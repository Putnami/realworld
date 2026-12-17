import { endpoint } from '@putnami/application';
import { updateArticle } from '../../../server/conduit';
import { requireUser, wrapped } from '../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    const userId = requireUser(ctx);
    return { article: await updateArticle(ctx.params.slug, userId, await wrapped(ctx, 'article')) };
  });
