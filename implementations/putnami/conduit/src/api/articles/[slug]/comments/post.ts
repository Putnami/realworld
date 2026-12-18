import { endpoint, json } from '@putnami/application';
import { addComment } from '../../../../server/articles';
import { envelope, userId } from '../../../../server/http';

/** POST /api/articles/:slug/comments */
export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => {
    const body = await ctx.body();
    const comment = await addComment(userId(ctx), ctx.params.slug, envelope(body, 'comment'));
    return json({ comment }, { status: 201 });
  });
