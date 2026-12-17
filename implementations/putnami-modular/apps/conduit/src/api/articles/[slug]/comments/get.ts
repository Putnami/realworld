import { CommentService } from 'comments';
import { apiEndpoint } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** GET /api/articles/:slug/comments. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params.slug, ctx.deps.session.userId()) }));
