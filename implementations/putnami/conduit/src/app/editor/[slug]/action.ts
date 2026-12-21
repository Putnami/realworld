import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { editorValues } from '../../../articles/editor-input';
import { requireViewer } from '../../../auth/session';
import { DomainError } from '../../../lib/errors';
import { required } from '../../../lib/input';
import type { EditorFailure } from '../../../ui/editor';

/** Saves the article, its tags replaced by the ones of the form. */
export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const viewer = requireViewer(ctx);
    const values = editorValues(((await ctx.body()) ?? {}) as Record<string, unknown>);
    try {
      const fields = { ...values };
      const article = await articles.update(ctx.params.slug, viewer, {
        title: required(fields, 'title'),
        description: required(fields, 'description'),
        body: required(fields, 'body'),
        tagList: values.tagList,
      });
      return redirect(`/article/${article.slug}`, 303);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return invalid<EditorFailure>({ values, errors: error.body.errors }, { status: error.status });
    }
  });
