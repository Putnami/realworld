import { endpoint } from '@putnami/application';
import { currentUserId } from '../../../server/auth';
import { profile } from '../../../server/conduit';

export default endpoint()
  .params({ username: String })
  .handle(async (ctx) => ({ profile: await profile(ctx.params.username, currentUserId(ctx)) }));
