import { endpoint, json } from '@putnami/application';
import { ArticleService } from 'articles';
import { requireViewer } from '../../server/auth';
import { envelope } from '../../server/present';

export default endpoint()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const authorId = requireViewer(ctx);
    const article = await ctx.deps.articles.create(authorId, envelope(await ctx.body(), 'article'));
    return json({ article }, { status: 201 });
  });
