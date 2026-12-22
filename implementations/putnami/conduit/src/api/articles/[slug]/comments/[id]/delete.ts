import { endpoint } from '@putnami/application';
import { requireViewer } from '../../../../../auth/viewer';
import { CommentService } from '../../../../../comments/comments.service';

export default endpoint()
  .secure()
  .params({ slug: String, id: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.remove(ctx.params.slug, requireViewer(ctx), Number(ctx.params.id));
  });
