import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { IdentityService } from 'identity';

/** The settings form of the signed-in user. */
export default loader()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const user = ctx.user?.sub ? await identity.get(ctx.user.sub) : undefined;
    if (!user) return redirect('/login', 302);
    return { image: user.image ?? '', username: user.username, bio: user.bio ?? '', email: user.email };
  });
