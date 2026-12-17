import { endpoint, json } from '@putnami/application';
import { addComment } from '../../../../server/conduit';
import { requireUser, wrapped } from '../../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    const userId = requireUser(ctx);
    const comment = await addComment(ctx.params.slug, userId, await wrapped(ctx, 'comment'));
    return json({ comment }, { status: 201 });
  });
