import { endpoint, json } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';
import { viewerId } from '../../auth/viewer';
import { required, tagList, wrapped } from '../../lib/input';

/** POST /api/articles */
export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'article');
    const article = await ctx.deps.articles.create(viewerId(ctx) ?? '', {
      title: required(fields, 'title'),
      description: required(fields, 'description'),
      body: required(fields, 'body'),
      tagList: tagList(fields) ?? [],
    });
    return json({ article }, { status: 201 });
  });
