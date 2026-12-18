import { endpoint } from '@putnami/application';
import { envelope, userId } from '../../server/http';
import { toAuthUser, updateUser } from '../../server/users';

/** PUT /api/user: update the signed-in user. */
export default endpoint()
  .handle(async (ctx) => ({ user: toAuthUser(await updateUser(userId(ctx), envelope(await ctx.body(), 'user'))) }));
