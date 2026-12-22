import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { requireViewer } from '../../../auth/viewer';
import { envelope, optionalString, optionalTags } from '../../../domain/validation';

export default endpoint()
  .secure()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'article');
    const article = await ctx.deps.articles.update(requireViewer(ctx), ctx.params.slug, {
      title: optionalString(input, 'title') ?? undefined,
      description: optionalString(input, 'description') ?? undefined,
      body: optionalString(input, 'body') ?? undefined,
      tagList: optionalTags(input),
    });
    return { article };
  });
