import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { requireViewer } from '../../../auth/current';

export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ article?: Record<string, unknown> }>();
    return { article: await ctx.deps.articles.update(ctx.params.slug, requireViewer(ctx), body?.article ?? {}) };
  });
