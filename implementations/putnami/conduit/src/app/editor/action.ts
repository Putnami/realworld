import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../articles/articles.service';
import { formAction } from '../../auth/session';
import { viewerOf } from '../../auth/viewer';
import { unprocessable } from '../../domain/errors';
import { editorBody, tagsOf, valuesOf } from '../../pages/editor';

export default action()
  .body(editorBody)
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const viewerId = viewerOf(ctx);
    if (!viewerId) return redirect('/login', 303);
    const form = (await ctx.body()) ?? {};
    return formAction(valuesOf(form), async () => {
      const required = (field: 'title' | 'description' | 'body') => {
        const value = form[field];
        if (!value?.trim()) throw unprocessable(field, "can't be blank");
        return value;
      };
      const article = await articles.create(viewerId, {
        title: required('title'),
        description: required('description'),
        body: required('body'),
        tagList: tagsOf(form),
      });
      return redirect(`/article/${article.slug}`, 303);
    });
  });
