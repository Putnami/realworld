import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { userIdOf } from '../../auth';
import { UserService } from '../../users';

/** The settings form of the signed-in user; a visitor goes to the login page. */
export default loader()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const id = userIdOf(ctx.user);
    const user = id ? await users.get(id) : undefined;
    if (!user) return redirect('/login', 303);
    return { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' };
  });
