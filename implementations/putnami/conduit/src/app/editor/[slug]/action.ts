import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';
import { articleFields, formAction, formFields } from '../../../lib';

/** Saves the edited article and shows it. */
export default action()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    const fields = articleFields(await formFields(ctx.body()));
    return formAction(async () => {
      const article = await articles.update(ctx.params.slug, id, fields);
      return redirect(`/article/${article.slug}`, 303);
    });
  });
