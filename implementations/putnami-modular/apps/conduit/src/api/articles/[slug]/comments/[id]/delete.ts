import { endpoint } from '@putnami/application';
import { CommentService } from 'comments';
import { userId } from '../../../../../lib/request';

export default endpoint()
  .params({ slug: String, id: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.delete(userId(ctx), ctx.params.slug, Number(ctx.params.id));
  });
