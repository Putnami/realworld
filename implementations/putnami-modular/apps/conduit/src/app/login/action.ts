import { action, invalid, Optional } from '@putnami/web';
import { errorMessages, IdentityService } from 'identity';
import { signedInRedirect } from '../../lib/session';

export interface AuthFailure {
  errors: string[];
  username?: string;
  email: string;
}

/** Signs in and opens the session. */
export default action()
  .body({ email: Optional(String), password: Optional(String) })
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const { email, password } = await ctx.body();
    try {
      const user = await identity.login({ email: email ?? '', password: password ?? '' });
      return signedInRedirect('/', identity.authUser(user).token);
    } catch (error) {
      const errors = errorMessages(error);
      if (!errors) throw error;
      return invalid<AuthFailure>({
        errors: errors.map((e) => (e === 'credentials invalid' ? 'email or password is invalid' : e)),
        email: email ?? '',
      });
    }
  });
