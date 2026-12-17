import { json } from '@putnami/application';
import { CommentService } from 'comments';
import { apiEndpoint, jsonBody, wrapped } from '../../../../lib/api';
import { Session } from '../../../../lib/session';

/** POST /api/articles/:slug/comments. */
export default apiEndpoint()
  .params({ slug: String })
  .inject({ session: Session, comments: CommentService })
  .handle(async (ctx) => {
    const authorId = ctx.deps.session.requireUser();
    const input = wrapped(await jsonBody(ctx.req), 'comment');
    return json({ comment: await ctx.deps.comments.add(authorId, ctx.params.slug, input) }, { status: 201 });
  });
