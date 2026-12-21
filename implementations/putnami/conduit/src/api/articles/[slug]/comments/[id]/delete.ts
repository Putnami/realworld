import { endpoint } from '@putnami/application';
import { viewerId } from '../../../../../auth/viewer';
import { CommentService } from '../../../../../comments/comments.service';
import { notFound } from '../../../../../lib/errors';

/** DELETE /api/articles/:slug/comments/:id: 204 */
export default endpoint()
  .params({ slug: String, id: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const id = Number.parseInt(ctx.params.id, 10);
    if (!Number.isSafeInteger(id)) throw notFound('comment');
    await ctx.deps.comments.remove(ctx.params.slug, viewerId(ctx) ?? '', id);
  });
