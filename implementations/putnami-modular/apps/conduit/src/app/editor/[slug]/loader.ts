import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = ctx.user?.sub;
    if (!id) throw redirect('/login');
    const article = await articles.get(ctx.params.slug, id);
    if ((await articles.authorOf(ctx.params.slug)) !== id) throw redirect(`/article/${article.slug}`);
    return {
      values: { title: article.title, description: article.description, body: article.body, tagList: article.tagList },
    };
  });
