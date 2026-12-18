import { endpoint, json } from '@putnami/application';
import { CommentService } from 'comments';
import { requireViewer } from '../../../../server/auth';
import { envelope } from '../../../../server/present';

export default endpoint()
  .params({ slug: String })
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const authorId = requireViewer(ctx);
    const comment = await ctx.deps.comments.add(authorId, ctx.params.slug, envelope(await ctx.body(), 'comment'));
    return json({ comment }, { status: 201 });
  });
