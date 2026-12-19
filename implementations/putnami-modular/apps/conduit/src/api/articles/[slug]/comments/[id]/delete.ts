import { endpoint } from '@putnami/application';
import { CommentService } from 'comments';
import { currentUserId } from '../../../../../lib/api';

/** DELETE /api/articles/:slug/comments/:id */
export default endpoint()
  .params({ slug: String, id: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.delete(currentUserId(ctx), ctx.params.slug, Number(ctx.params.id));
  });
