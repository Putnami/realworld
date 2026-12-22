import { endpoint, json } from '@putnami/application';
import { ArticleService } from 'articles';
import { bodyOf, userId } from '../../lib/request';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) =>
    json({ article: await ctx.deps.articles.create(userId(ctx), await bodyOf(ctx, 'article')) }, { status: 201 }),
  );
