import { endpoint } from '@putnami/application';
import { CommentService } from '../../../../comments';
import { viewerId } from '../../../../http/request';

export default endpoint()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params.slug, viewerId(ctx)) }));
