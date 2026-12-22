import { loader } from '@putnami/web';
import { IdentityService } from 'identity';

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const id = ctx.user?.sub;
    const user = id ? await identity.current(id) : undefined;
    return { user: user ? { username: user.username, image: user.image } : null };
  });
