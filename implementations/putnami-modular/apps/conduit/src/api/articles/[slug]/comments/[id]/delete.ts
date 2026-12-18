import { endpoint } from '@putnami/application';
import { CommentService } from 'comments';
import { requireViewer } from '../../../../../server/auth';

export default endpoint()
  .params({ slug: String, id: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.delete(requireViewer(ctx), ctx.params.slug, Number(ctx.params.id));
  });
