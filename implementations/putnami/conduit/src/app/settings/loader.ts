import { loader } from '@putnami/web';
import type { Viewer } from '../../lib/types';
import { ConduitService } from '../../server/conduit';
import { requireViewer } from '../../server/web';

export default loader()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<{ user: Viewer }> => {
    const { username, email, bio, image } = await conduit.currentUser(requireViewer(ctx.user));
    return { user: { username, email, bio, image } };
  });
