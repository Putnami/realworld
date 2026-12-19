import { redirect } from '@putnami/application';
import { action, invalid, OneOf, Optional } from '@putnami/web';
import { errorMessages, IdentityService, type UserUpdate } from 'identity';
import { signedOutRedirect } from '../../lib/session';

export interface SettingsFailure {
  errors: string[];
}

/** Updates the signed-in user, or signs out. */
export default action()
  .body({
    intent: Optional(OneOf('update', 'logout')),
    image: Optional(String),
    username: Optional(String),
    bio: Optional(String),
    email: Optional(String),
    password: Optional(String),
  })
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const body = await ctx.body();
    if (body.intent === 'logout') return signedOutRedirect('/');
    const id = ctx.user?.sub;
    if (!id) return redirect('/login', 303);
    const patch: UserUpdate = {
      image: body.image ?? '',
      username: body.username ?? '',
      bio: body.bio ?? '',
      email: body.email ?? '',
    };
    if (body.password) patch.password = body.password;
    try {
      const user = await identity.update(id, patch);
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    } catch (error) {
      const errors = errorMessages(error);
      if (!errors) throw error;
      return invalid<SettingsFailure>({ errors });
    }
  });
