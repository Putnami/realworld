import { CommentService } from 'comments';
import { apiEndpoint } from '../../../../../lib/api';
import { Session } from '../../../../../lib/session';

/** DELETE /api/articles/:slug/comments/:id: 204. */
export default apiEndpoint()
  .params({ slug: String, id: String })
  .inject({ session: Session, comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.delete(ctx.deps.session.requireUser(), ctx.params.slug, Number(ctx.params.id));
  });
