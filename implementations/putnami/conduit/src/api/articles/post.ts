import { endpoint, json } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';
import { requireViewer } from '../../auth/current';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const body = await ctx.body<{ article?: Record<string, unknown> }>();
    return json({ article: await ctx.deps.articles.create(requireViewer(ctx), body?.article ?? {}) }, { status: 201 });
  });
