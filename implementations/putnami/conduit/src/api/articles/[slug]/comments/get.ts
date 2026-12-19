import { endpoint } from '@putnami/application';
import { viewerId } from '../../../../auth/current';
import { CommentService } from '../../../../comments/comments.service';

export default endpoint()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params.slug, viewerId(ctx)) }));
