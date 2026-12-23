import { endpoint } from '@putnami/application';
import { CommentService } from 'comments';
import { requireUserId } from '../../../../../server/request';

export default endpoint()
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    await ctx.deps.comments.remove(requireUserId(ctx), ctx.params['slug'] as string, Number(ctx.params['id']));
  });
