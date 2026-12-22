import { endpoint, json } from '@putnami/application';
import { requireViewer } from '../../../../auth/viewer';
import { CommentService } from '../../../../comments/comments.service';
import { envelope, requiredString } from '../../../../domain/validation';

export default endpoint()
  .secure()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'comment');
    const body = requiredString(input, 'body');
    const comment = await ctx.deps.comments.add(ctx.params.slug, requireViewer(ctx), body);
    return json({ comment }, { status: 201 });
  });
