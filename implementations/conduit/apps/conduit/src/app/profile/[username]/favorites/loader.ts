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
  .inject({ profiles: ProfileService, articles: ArticleService, blocks: BlockService, users: UserService })
  .handle(async ({ profiles, articles, blocks, users }, ctx): Promise<ProfilePageData> => {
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
