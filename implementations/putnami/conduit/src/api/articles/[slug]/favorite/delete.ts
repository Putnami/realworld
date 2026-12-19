import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../../articles/articles.service';
import { requireViewer } from '../../../../auth/current';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.favorite(ctx.params.slug, requireViewer(ctx), false) }));
