import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../../articles/articles.service';
import { viewerOf } from '../../../../auth/viewer';
import { loadProfile } from '../../../../pages/profile';
import { UserService } from '../../../../users/users.service';

export default loader()
  .params({ username: String })
  .query({ page: Optional(Int) })
  .inject({ articles: ArticleService, users: UserService })
  .handle(async ({ articles, users }, ctx) =>
    loadProfile(articles, users, viewerOf(ctx), ctx.params.username, 'favorites', ctx.queryParams().page),
  );
