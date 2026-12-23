import { endpoint, Int } from '@putnami/application';
import { userIdOf } from '../../../../../auth';
import { CommentService } from '../../../../../comments';

export default endpoint()
  .params({ slug: String, id: Int })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.remove(ctx.params.slug, ctx.params.id, userIdOf(ctx.user) ?? 0);
  });
