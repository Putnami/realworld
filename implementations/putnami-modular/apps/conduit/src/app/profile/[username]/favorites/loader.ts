import { loader, Optional } from '@putnami/web';
import { ArticleService } from 'articles';
import { IdentityService } from 'identity';
import { ProfileService } from 'profiles';
import { pageNumber } from '../../../../lib/format';
import { loadProfile } from '../../../../server/profile';

export default loader()
  .params({ username: String })
  .query({ page: Optional(String) })
  .inject({ profiles: ProfileService, articles: ArticleService, identity: IdentityService })
  .handle(async ({ profiles, articles, identity }, ctx) => {
    const viewerId = ctx.user?.sub;
    const viewer = viewerId ? await identity.get(viewerId) : undefined;
    return loadProfile(
      { profiles, articles },
      { id: viewer?.id, username: viewer?.username },
      ctx.params.username,
      'favorites',
      pageNumber(ctx.queryParams().page),
    );
  });
