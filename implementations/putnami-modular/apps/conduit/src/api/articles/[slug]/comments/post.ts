import { endpoint, json } from '@putnami/application';
import { CommentService } from 'comments';
import { bodyOf, userId } from '../../../../lib/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const { body } = await bodyOf(ctx, 'comment');
    return json({ comment: await ctx.deps.comments.add(userId(ctx), ctx.params.slug, body) }, { status: 201 });
  });
