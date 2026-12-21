import { Optional } from '@putnami/database';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../../articles/articles.service';
import { loadProfile } from '../../../../articles/profile-page';
import type { ProfileData } from '../../../../ui/profile';
import { UserService } from '../../../../users/users.service';

export default loader()
  .params({ username: String })
  .query({ page: Optional(String) })
  .inject({ users: UserService, articles: ArticleService })
  .handle(({ users, articles }, ctx): Promise<ProfileData> => loadProfile(users, articles, ctx, 'favorites'));
