import { loader } from '@putnami/web';
import { userIdOf } from '../auth';
import { UserService } from '../users';

/** The signed-in user of the navbar, or null. */
export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const id = userIdOf(ctx.user);
    const user = id ? await users.get(id) : undefined;
    return { user: user ? { username: user.username, image: user.image ?? null } : null };
  });
