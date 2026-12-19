import { endpoint } from '@putnami/application';
import { requireViewer } from '../../../../../auth/current';
import { CommentService } from '../../../../../comments/comments.service';

export default endpoint()
  .params({ slug: String, id: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.remove(ctx.params.slug, Number(ctx.params.id), requireViewer(ctx));
  });
