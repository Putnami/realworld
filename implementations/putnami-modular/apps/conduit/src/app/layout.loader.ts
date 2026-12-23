import { loader } from '@putnami/web';
import { IdentityService } from 'identity';
import type { LayoutData } from '../lib/format';
import { userIdOf } from '../server/request';

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx): Promise<LayoutData> => {
    const userId = userIdOf(ctx);
    const user = userId ? await identity.current(userId) : undefined;
    return { user: user ? { username: user.username, email: user.email, bio: user.bio, image: user.image } : null };
  });
