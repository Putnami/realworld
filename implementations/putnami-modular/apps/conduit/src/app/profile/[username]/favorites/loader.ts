import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { ProfileService } from 'profiles';
import { profileData } from '../../../../server/profile';

export default loader()
  .inject({ profiles: ProfileService, articles: ArticleService })
  .handle(({ profiles, articles }, ctx) => profileData(profiles, articles, ctx as never, 'favorites'));
