import { endpoint, json } from '@putnami/application';
import { userIdOf } from '../../../../auth';
import { CommentService } from '../../../../comments';
import { section } from '../../../../lib';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const comment = await ctx.deps.comments.add(
      ctx.params.slug,
      userIdOf(ctx.user) ?? 0,
      await section(ctx.body(), 'comment'),
    );
    return json({ comment }, { status: 201 });
  });
