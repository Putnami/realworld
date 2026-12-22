import { endpoint, json } from '@putnami/application';
import { CommentService } from '../../../../comments';
import { bodyPart, signedInId } from '../../../../http/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .csrfExempt()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const { body } = await bodyPart(ctx, 'comment');
    const comment = await ctx.deps.comments.add(signedInId(ctx), ctx.params.slug, body);
    return json({ comment }, { status: 201 });
  });
