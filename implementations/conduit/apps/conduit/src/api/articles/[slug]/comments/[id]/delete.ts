import { endpoint } from '@putnami/application';
import { CommentService } from '../../../../../comments';
import { signedInId } from '../../../../../http/request';

export default endpoint()
  .params({ slug: String, id: String })
  .secure()
  .csrfExempt()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.delete(signedInId(ctx), ctx.params.slug, Number(ctx.params.id));
  });
