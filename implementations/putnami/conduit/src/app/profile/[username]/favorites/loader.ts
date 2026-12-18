import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ConduitService } from '../../../../server/conduit';
import { loadProfile } from '../../../../server/profile-loader';
import type { ProfileData } from '../../../../ui/ProfileView';

export default loader()
  .params({ username: String })
  .query({ page: Optional(Int) })
  .inject({ conduit: ConduitService })
  .handle(
    async ({ conduit }, ctx): Promise<ProfileData> =>
      loadProfile(conduit, ctx.user, ctx.params.username, 'favorites', ctx.queryParams().page),
  );
