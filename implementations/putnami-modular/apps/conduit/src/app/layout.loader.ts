import { IdentityService } from 'identity';
import { loader } from '@putnami/web';
import type { LayoutData } from '../lib/viewer';

/** The signed-in user of every page, from the session cookie. */
export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx): Promise<LayoutData> => {
    const id = ctx.user?.sub;
    const user = id ? await identity.get(id) : undefined;
    return { viewer: user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null };
  });
