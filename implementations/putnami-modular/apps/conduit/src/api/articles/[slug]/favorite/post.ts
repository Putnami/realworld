import { endpoint } from '@putnami/application';
import { ArticleService } from 'articles';
import { requireViewer } from '../../../../server/auth';

export default endpoint()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.favorite(requireViewer(ctx), ctx.params.slug) }));
