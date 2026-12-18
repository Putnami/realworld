import { loader } from '@putnami/web';
import type { Viewer } from '../lib/types';
import { ConduitService, DomainError } from '../server/conduit';
import { viewerIdOf } from '../server/http';

/** The signed-in user every page's header shows, from the session cookie. */
export default loader()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<{ viewer: Viewer | null }> => {
    const id = viewerIdOf(ctx.user);
    if (id === null) return { viewer: null };
    try {
      const { username, email, bio, image } = await conduit.currentUser(id);
      return { viewer: { username, email, bio, image } };
    } catch (error) {
      if (error instanceof DomainError) return { viewer: null };
      throw error;
    }
  });
