import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/current';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const id = viewerId(ctx);
    if (id === undefined) throw redirect('/login');
    const article = await articles.get(ctx.params.slug, id);
    return { title: article.title, description: article.description, body: article.body, tagList: article.tagList };
  });
