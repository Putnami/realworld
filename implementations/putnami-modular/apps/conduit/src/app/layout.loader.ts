import { loader } from '@putnami/web';
import { IdentityService } from 'identity';
import type { ViewerView } from '../lib/types';
import { viewerId } from '../server/auth';

export interface LayoutData {
  viewer: ViewerView | null;
}

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx): Promise<LayoutData> => {
    const id = viewerId(ctx);
    const session = id ? await identity.current(id) : undefined;
    return {
      viewer: session
        ? { username: session.username, email: session.email, bio: session.bio, image: session.image }
        : null,
    };
  });
