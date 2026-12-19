import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerId } from '../../auth/current';
import { UserService } from '../../users/users.service';

export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const id = viewerId(ctx);
    if (id === undefined) throw redirect('/login');
    const row = await users.current(id);
    return { username: row.username, email: row.email, bio: row.bio ?? '', image: row.image ?? '' };
  });
