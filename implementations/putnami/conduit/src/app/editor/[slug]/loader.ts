import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerOf } from '../../../auth/viewer';
import { forbidden } from '../../../domain/errors';
import { UserService } from '../../../users/users.service';

export default loader()
  .params({ slug: String })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx) => {
    const viewer = await users.byId(viewerOf(ctx));
    if (!viewer) return redirect('/login', 303);
    const article = await articles.get(ctx.params.slug, viewer.id);
    if (article.author.username !== viewer.username) throw forbidden('article');
    return { article };
  });
