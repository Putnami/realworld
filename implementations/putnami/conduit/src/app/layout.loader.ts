import { loader } from '@putnami/web';
import { viewerId } from '../auth/current';
import { UserService } from '../users/users.service';

export interface SessionUser {
  username: string;
  image: string | null;
}

export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx): Promise<{ user: SessionUser | null }> => {
    const id = viewerId(ctx);
    if (id === undefined) return { user: null };
    try {
      const row = await users.current(id);
      return { user: { username: row.username, image: row.image } };
    } catch {
      return { user: null };
    }
  });
