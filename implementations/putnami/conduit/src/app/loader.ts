import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../articles/articles.service';
import { viewerOf } from '../auth/viewer';
import { loadHome } from '../pages/home';
import { UserService } from '../users/users.service';

export default loader()
  .query({ feed: Optional(String), page: Optional(Int) })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx) => {
    const query = ctx.queryParams();
    return loadHome(articles, users, viewerOf(ctx), { feed: query.feed, page: query.page });
  });
