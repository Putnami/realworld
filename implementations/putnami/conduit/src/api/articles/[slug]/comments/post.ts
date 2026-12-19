import { endpoint, json } from '@putnami/application';
import { requireViewer } from '../../../../auth/current';
import { CommentService } from '../../../../comments/comments.service';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ comment?: Record<string, unknown> }>();
    const comment = await ctx.deps.comments.add(ctx.params.slug, requireViewer(ctx), body?.comment ?? {});
    return json({ comment }, { status: 201 });
  });
