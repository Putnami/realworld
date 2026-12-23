import { endpoint } from '@putnami/application';
import { type ArticleInput, ArticleService } from 'articles';
import { requireUserId, userIdOf, wrapped } from '../../../server/request';

export const GET = endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.get(ctx.params['slug'] as string, userIdOf(ctx)) }));

export const PUT = endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const input = await wrapped<ArticleInput>(ctx, 'article');
    return { article: await ctx.deps.articles.update(requireUserId(ctx), ctx.params['slug'] as string, input) };
  });

export const DELETE = endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    await ctx.deps.articles.delete(requireUserId(ctx), ctx.params['slug'] as string);
  });
