import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../http/request';
import { UserService } from '../../identity';
import type { SessionUser } from '../../lib/view';

export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx): Promise<{ user: SessionUser }> => {
    const id = viewerId(ctx);
    const user = id ? await users.byId(id) : undefined;
    if (!user) throw redirect('/login');
    return { user: { username: user.username, email: user.email, bio: user.bio, image: user.image } };
  });
