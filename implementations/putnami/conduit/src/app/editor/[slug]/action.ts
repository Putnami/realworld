import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { formAction } from '../../../auth/session';
import { viewerOf } from '../../../auth/viewer';
import { unprocessable } from '../../../domain/errors';
import { editorBody, tagsOf, valuesOf } from '../../../pages/editor';

export default action()
  .params({ slug: String })
  .body(editorBody)
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const viewerId = viewerOf(ctx);
    if (!viewerId) return redirect('/login', 303);
    const form = (await ctx.body()) ?? {};
    return formAction(valuesOf(form), async () => {
      for (const field of ['title', 'description', 'body'] as const) {
        if (!form[field]?.trim()) throw unprocessable(field, "can't be blank");
      }
      const article = await articles.update(viewerId, ctx.params.slug, {
        title: form.title ?? undefined,
        description: form.description ?? undefined,
        body: form.body ?? undefined,
        tagList: tagsOf(form),
      });
      return redirect(`/article/${article.slug}`, 303);
    });
  });
