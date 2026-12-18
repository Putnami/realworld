import { endpoint } from '@putnami/application';
import { tokenMissing } from '../../server/errors';
import { userId } from '../../server/http';
import { findUserById, toAuthUser } from '../../server/users';

/** GET /api/user: the signed-in user. */
export default endpoint()
  .handle(async (ctx) => {
    const user = await findUserById(userId(ctx));
    if (!user) throw tokenMissing();
    return { user: toAuthUser(user) };
  });
