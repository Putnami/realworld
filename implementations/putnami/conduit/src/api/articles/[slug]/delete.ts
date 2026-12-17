import { endpoint } from '@putnami/application';
import { deleteArticle } from '../../../server/conduit';
import { requireUser } from '../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    await deleteArticle(ctx.params.slug, requireUser(ctx));
  });
