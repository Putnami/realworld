import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { IdentityService } from 'identity';
import type { ViewerView } from '../../lib/types';
import { requireViewerOrLogin } from '../../server/session';

export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx): Promise<{ user: ViewerView }> => {
    const session = await identity.current(requireViewerOrLogin(ctx));
    if (!session) throw redirect('/login', 303);
    return { user: { username: session.username, email: session.email, bio: session.bio, image: session.image } };
  });
