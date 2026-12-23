import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';

/** The form of an article its author edits; others go to the article. */
export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    const article = await articles.get(ctx.params.slug, id);
    const mine = await articles.owned(ctx.params.slug, id).then(
      () => true,
      () => false,
    );
    if (!mine) return redirect(`/article/${article.slug}`, 303);
    const { title, description, body, tagList } = article;
    return { values: { title, description, body, tagList } };
  });
