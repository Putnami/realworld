import { endpoint } from '@putnami/application';
import { userId } from '../../../../server/http';
import { setFollowing } from '../../../../server/users';

/** DELETE /api/profiles/:username/follow */
export default endpoint()
  .params({ username: String })
  .handle(async (ctx) => ({ profile: await setFollowing(userId(ctx), ctx.params.username, false) }));
