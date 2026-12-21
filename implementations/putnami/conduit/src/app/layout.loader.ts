import { loader } from '@putnami/web';
import { viewerId } from '../auth/viewer';
import type { Viewer } from '../ui/types';
import { UserService } from '../users/users.service';

/** The signed-in user of every page, for the header. */
export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx): Promise<{ viewer: Viewer | null }> => {
    const id = viewerId(ctx);
    const user = id ? await users.get(id) : undefined;
    return { viewer: user ? { username: user.username, image: user.image } : null };
  });
