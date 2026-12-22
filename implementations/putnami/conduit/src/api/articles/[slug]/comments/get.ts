import { endpoint } from '@putnami/application';
import { viewerOf } from '../../../../auth/viewer';
import { CommentService } from '../../../../comments/comments.service';

export default endpoint()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params.slug, viewerOf(ctx)) }));
