import { redirect } from '@putnami/application';
import { IdentityService } from 'identity';
import { loader } from '@putnami/web';
import { Session } from '../../lib/session';
import type { CurrentUser } from '../../lib/view';
import { currentUser } from '../../lib/web';

export default loader()
  .inject({ session: Session, identity: IdentityService })
  .handle(async ({ session, identity }): Promise<{ user: CurrentUser }> => {
    const user = await currentUser(session, identity);
    if (!user) redirect('/login', 302);
    return { user: user as CurrentUser };
  });
