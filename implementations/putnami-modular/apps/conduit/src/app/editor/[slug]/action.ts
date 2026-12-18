import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { ArticleService } from 'articles';
import { type EditorForm, editorInput } from '../../../server/editor-form';
import { formErrors, requireViewerOrLogin } from '../../../server/session';

export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const userId = requireViewerOrLogin(ctx);
    const { input, values } = editorInput((await ctx.body<EditorForm>()) ?? {});
    try {
      const article = await articles.update(userId, ctx.params.slug, input);
      return redirect(`/article/${article.slug}`, 303);
    } catch (error) {
      return invalid({ errors: formErrors(error), values });
    }
  });
