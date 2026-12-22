import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { viewerOf } from '../../auth/viewer';
import { UserService } from '../../users/users.service';

export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const user = await users.byId(viewerOf(ctx));
    if (!user) return redirect('/login', 303);
    return { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' };
  });
