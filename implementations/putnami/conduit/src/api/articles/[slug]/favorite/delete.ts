import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../../articles/articles.service';
import { requireViewer } from '../../../../auth/viewer';

export default endpoint()
  .secure()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.favorite(requireViewer(ctx), ctx.params.slug, false) }));
