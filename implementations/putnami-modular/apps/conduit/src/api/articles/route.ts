import { endpoint, json } from '@putnami/application';
import { type ArticleInput, ArticleService } from 'articles';
import { pageOf } from 'kernel';
import { intOf, queryOf, requireUserId, userIdOf, wrapped } from '../../server/request';

export const GET = endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const q = queryOf(ctx);
    return ctx.deps.articles.list(
      { tag: q.get('tag'), author: q.get('author'), favorited: q.get('favorited') },
      pageOf(intOf(q.get('limit')), intOf(q.get('offset'))),
      userIdOf(ctx),
    );
  });

export const POST = endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const input = await wrapped<ArticleInput>(ctx, 'article');
    return json({ article: await ctx.deps.articles.create(requireUserId(ctx), input) }, { status: 201 });
  });
