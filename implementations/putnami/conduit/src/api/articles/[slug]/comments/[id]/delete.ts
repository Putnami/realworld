import { endpoint } from '@putnami/application';
import { deleteComment } from '../../../../../server/conduit';
import { requireUser } from '../../../../../server/http';

export default endpoint()
  .params({ slug: String, id: String })
  .handle(async (ctx) => {
    const userId = requireUser(ctx);
    await deleteComment(ctx.params.slug, Number(ctx.params.id), userId);
  });
