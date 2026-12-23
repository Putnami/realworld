import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { IdentityService } from 'identity';
import { userIdOf } from '../../server/request';

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const userId = userIdOf(ctx);
    const user = userId ? await identity.current(userId) : undefined;
    if (!user) throw redirect('/login', 302);
    return { user: { username: user.username, email: user.email, bio: user.bio ?? '', image: user.image ?? '' } };
  });
