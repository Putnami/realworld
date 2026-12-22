import { loader } from '@putnami/web';
import { viewerId } from '../http/request';
import { UserService } from '../identity';
import type { SessionUser } from '../lib/view';

export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx): Promise<{ user: SessionUser | null }> => {
    const id = viewerId(ctx);
    const user = id ? await users.byId(id) : undefined;
    return { user: user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null };
  });
