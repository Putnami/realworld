import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from 'articles';
import { editorInput, editorValues } from '../../../lib/editor';
import { formErrors } from '../../../lib/forms';

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = ctx.user?.sub;
    if (!id) return redirect('/login', 303);
    const input = editorInput(((await ctx.body()) ?? {}) as Record<string, unknown>);
    try {
      const article = await articles.update(id, ctx.params.slug, input);
      return redirect(`/article/${article.slug}`, 303);
    } catch (error) {
      return formErrors(error, editorValues(input) as unknown as Record<string, string>);
    }
  });
