import { endpoint } from '@putnami/application';
import { viewerId } from '../../../server/http';
import { getProfile, toProfile } from '../../../server/users';

/** GET /api/profiles/:username */
export default endpoint()
  .params({ username: String })
  .handle(async (ctx) => ({ profile: toProfile(await getProfile(ctx.params.username, viewerId(ctx))) }));
