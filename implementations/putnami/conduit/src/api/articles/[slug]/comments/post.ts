import { endpoint, json } from '@putnami/application';
import { viewerId } from '../../../../auth/viewer';
import { CommentService } from '../../../../comments/comments.service';
import { required, wrapped } from '../../../../lib/input';

/** POST /api/articles/:slug/comments */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'comment');
    const body = required(fields, 'body');
    const comment = await ctx.deps.comments.add(ctx.params.slug, viewerId(ctx) ?? '', body);
    return json({ comment }, { status: 201 });
  });
