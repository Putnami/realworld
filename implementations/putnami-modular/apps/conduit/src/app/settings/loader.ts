import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { IdentityService } from 'identity';

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const id = ctx.user?.sub;
    const user = id ? await identity.current(id) : undefined;
    if (!user) throw redirect('/login');
    return { user: { username: user.username, email: user.email, bio: user.bio, image: user.image } };
  });
