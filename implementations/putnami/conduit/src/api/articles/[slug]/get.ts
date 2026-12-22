import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { viewerOf } from '../../../auth/viewer';

export default endpoint()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => ({ article: await ctx.deps.articles.get(ctx.params.slug, viewerOf(ctx)) }));
