import { loader } from '@putnami/web';
import { viewerOf } from '../auth/viewer';
import { UserService } from '../users/users.service';

/** The signed-in user of the page, from the session cookie, or null. */
export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const user = await users.byId(viewerOf(ctx));
    if (!user) return { user: null };
    const { token: _token, ...current } = users.toCurrentUser(user, '');
    return { user: current };
  });
