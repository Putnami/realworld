import { endpoint, json } from '@putnami/application';
import { CommentService } from 'comments';
import { requireUserId, userIdOf, wrapped } from '../../../../server/request';

export const GET = endpoint()
  .inject({ comments: CommentService })
  .handle(async (ctx) => ({ comments: await ctx.deps.comments.list(ctx.params['slug'] as string, userIdOf(ctx)) }));

export const POST = endpoint()
  .secure()
  .inject({ comments: CommentService })
  .handle(async (ctx) => {
    const input = await wrapped<{ body: string }>(ctx, 'comment');
    const comment = await ctx.deps.comments.add(requireUserId(ctx), ctx.params['slug'] as string, input.body);
    return json({ comment }, { status: 201 });
  });
