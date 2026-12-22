import { endpoint, json } from '@putnami/application';
import { ArticleService } from '../../articles/articles.service';
import { requireViewer } from '../../auth/viewer';
import { envelope, optionalTags, requiredString } from '../../domain/validation';

export default endpoint()
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'article');
    const article = await ctx.deps.articles.create(requireViewer(ctx), {
      title: requiredString(input, 'title'),
      description: requiredString(input, 'description'),
      body: requiredString(input, 'body'),
      tagList: optionalTags(input) ?? [],
    });
    return json({ article }, { status: 201 });
  });
