import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { loadProfile } from '../../../../lib/profile-page';

export default loader()
  .params({ username: String })
  .inject({ articles: ArticleService, profiles: ProfileService, identity: IdentityService })
  .handle((services, ctx) => loadProfile(services, ctx.params.username, 'favorites', ctx.req.url, ctx.user?.sub));
