import { endpoint } from '@putnami/application';
import { unbookmark } from '../../../../server/conduit';
import { requireUser } from '../../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    await unbookmark(ctx.params.slug, requireUser(ctx));
  });
