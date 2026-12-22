import { action } from '@putnami/web';
import { ProfileService } from 'profiles';
import { viewerId } from '../../../../http/request';
import { followFromProfile } from '../../../../web/profile';

export default action()
  .params({ username: String })
  .inject({ profiles: ProfileService })
  .handle(async ({ profiles }, ctx) =>
    followFromProfile(
      profiles,
      viewerId(ctx),
      (await ctx.body<Record<string, string>>()) ?? {},
      `/profile/${encodeURIComponent(ctx.params.username)}/favorites`,
    ),
  );
