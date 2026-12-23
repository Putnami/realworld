import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { requireUserId } from '../../../../server/request';

export const POST = endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({
    article: await ctx.deps.articles.favorite(requireUserId(ctx), ctx.params['slug'] as string),
  }));

export const DELETE = endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({
    article: await ctx.deps.articles.unfavorite(requireUserId(ctx), ctx.params['slug'] as string),
  }));
