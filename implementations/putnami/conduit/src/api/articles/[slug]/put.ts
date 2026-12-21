import { endpoint } from '@putnami/application';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/viewer';
import { optionalNonBlank, tagList, wrapped } from '../../../lib/input';

/** PUT /api/articles/:slug: changes the given fields; an absent tagList keeps the tags. */
export default endpoint()
  .params({ slug: String })
  .secure()
  .inject({ articles: ArticleService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'article');
    const article = await ctx.deps.articles.update(ctx.params.slug, viewerId(ctx) ?? '', {
      title: optionalNonBlank(fields, 'title'),
      description: optionalNonBlank(fields, 'description'),
      body: optionalNonBlank(fields, 'body'),
      tagList: tagList(fields),
    });
    return { article };
  });
