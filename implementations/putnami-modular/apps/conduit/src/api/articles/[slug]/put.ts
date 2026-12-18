import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { requireViewer } from '../../../server/auth';
import { envelope } from '../../../server/present';

export default endpoint()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const userId = requireViewer(ctx);
    return { article: await ctx.deps.articles.update(userId, ctx.params.slug, envelope(await ctx.body(), 'article')) };
  });
