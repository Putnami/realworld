import { Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../../articles/articles.service';
import { viewerId } from '../../../../auth/current';
import { loadProfile } from '../../../../users/profile.query';
import { UserService } from '../../../../users/users.service';

export default loader()
  .params({ username: String })
  .query({ page: Optional(String) })
  .inject({ users: UserService, articles: ArticleService })
  .handle(async ({ users, articles }, ctx) =>
    loadProfile(users, articles, viewerId(ctx), ctx.params.username, 'favorites', ctx.queryParams().page),
  );
