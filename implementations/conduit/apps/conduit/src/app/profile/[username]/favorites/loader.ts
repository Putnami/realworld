import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../../articles';
import { BlockService } from '../../../../blocks';
import { viewerId } from '../../../../http/request';
import { UserService } from '../../../../identity';
import { ProfileService } from '../../../../profiles';
import { type ProfilePageData, profilePageData } from '../../../../web/profile';

export default loader()
  .params({ username: String })
  .query({ page: Optional(Int) })
  .inject({ profiles: ProfileService, articles: ArticleService, users: UserService, blocks: BlockService })
  .handle(async ({ profiles, articles, users, blocks }, ctx): Promise<ProfilePageData> => {
    const viewer = viewerId(ctx);
    const me = viewer ? await users.byId(viewer) : undefined;
    return profilePageData(
      { profiles, articles, blocks },
      ctx.params.username,
      'favorites',
      ctx.queryParams().page,
      viewer,
      me?.username,
    );
  });
