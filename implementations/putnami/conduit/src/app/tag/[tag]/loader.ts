import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerOf } from '../../../auth/viewer';
import { loadHome } from '../../../pages/home';
import { UserService } from '../../../users/users.service';

export default loader()
  .params({ tag: String })
  .query({ page: Optional(Int) })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx) =>
    loadHome(articles, users, viewerOf(ctx), { tag: ctx.params.tag, page: ctx.queryParams().page }),
  );
