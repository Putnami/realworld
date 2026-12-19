import { action, invalid, Optional } from '@putnami/web';
import { errorMessages, IdentityService } from 'identity';
import { signedInRedirect } from '../../lib/session';
import type { AuthFailure } from '../login/action';

/** Registers a user and opens the session. */
export default action()
  .body({ username: Optional(String), email: Optional(String), password: Optional(String) })
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const { username, email, password } = await ctx.body();
    try {
      const user = await identity.register({ username: username ?? '', email: email ?? '', password: password ?? '' });
      return signedInRedirect('/', identity.authUser(user).token);
    } catch (error) {
      const errors = errorMessages(error);
      if (!errors) throw error;
      return invalid<AuthFailure>({ errors, username: username ?? '', email: email ?? '' });
    }
  });
