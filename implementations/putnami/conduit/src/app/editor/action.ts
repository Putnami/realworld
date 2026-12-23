import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ArticleService } from '../../articles';
import { userIdOf } from '../../auth';
import { articleFields, formAction, formFields } from '../../lib';

/** Publishes a new article and shows it. */
export default action()
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    const fields = articleFields(await formFields(ctx.body()));
    return formAction(async () => {
      const article = await articles.create(id, fields);
      return redirect(`/article/${article.slug}`, 303);
    });
  });
