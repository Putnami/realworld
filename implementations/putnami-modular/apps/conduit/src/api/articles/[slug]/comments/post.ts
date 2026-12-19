import { endpoint, json } from '@putnami/application';
import { CommentService } from 'comments';
import { bodyOf, currentUserId } from '../../../../lib/api';

/** POST /api/articles/:slug/comments */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const input = await bodyOf(ctx.req, 'comment');
    const comment = await ctx.deps.comments.add(currentUserId(ctx), ctx.params.slug, input['body']);
    return json({ comment }, { status: 201 });
  });
