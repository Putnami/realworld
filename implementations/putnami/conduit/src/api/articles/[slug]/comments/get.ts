import { endpoint } from '@putnami/application';
import { userIdOf } from '../../../../auth';
import { CommentService } from '../../../../comments';

export default endpoint()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params.slug, userIdOf(ctx.user)) }));
