import { action } from '@putnami/web';
import { BlockService } from '../../../../blocks';
import { viewerId } from '../../../../http/request';
import { ProfileService } from '../../../../profiles';
import { actOnProfile } from '../../../../web/profile';

export default action()
  .params({ username: String })
  .inject({ profiles: ProfileService, blocks: BlockService })
  .handle(async ({ profiles, blocks }, ctx) =>
    actOnProfile(
      { profiles, blocks },
      viewerId(ctx),
      (await ctx.body<Record<string, string>>()) ?? {},
      `/profile/${encodeURIComponent(ctx.params.username)}/favorites`,
    ),
  );
