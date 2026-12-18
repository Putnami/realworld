import { Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { loadProfilePage } from '../../../../server/profile-page';

export default loader()
  .params({ username: String })
  .query({ page: Optional(String) })
  .inject({ articles: ArticleService, profiles: ProfileService })
  .handle((services, ctx) => loadProfilePage(services, ctx, ctx.params.username, ctx.queryParams().page, 'favorites'));
