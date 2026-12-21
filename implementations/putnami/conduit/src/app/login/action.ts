import { action, invalid } from '@putnami/web';
import { signToken } from '../../auth/jwt';
import { redirectWithSession } from '../../auth/session';
import { DomainError } from '../../lib/errors';
import { required, requiredEmail } from '../../lib/input';
import { UserService } from '../../users/users.service';

export interface AuthFailure {
  email: string;
  username?: string;
  errors: Record<string, string[]>;
}

/** Signs in: the token goes into the httpOnly session cookie. */
export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    try {
      const user = await users.login(requiredEmail(fields), required(fields, 'password'));
      return redirectWithSession('/', signToken(user.id));
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      const errors = error.field === 'credentials' ? { 'email or password': ['is invalid'] } : error.body.errors;
      return invalid<AuthFailure>({ email: String(fields['email'] ?? ''), errors }, { status: error.status });
    }
  });
