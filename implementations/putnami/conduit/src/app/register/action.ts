import { action, invalid } from '@putnami/web';
import { signToken } from '../../auth/jwt';
import { redirectWithSession } from '../../auth/session';
import { DomainError } from '../../lib/errors';
import { password, required, requiredEmail } from '../../lib/input';
import { UserService } from '../../users/users.service';
import type { AuthFailure } from '../login/action';

/** Registers an account and signs it in. */
export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    try {
      const username = required(fields, 'username').trim();
      const email = requiredEmail(fields);
      const user = await users.register(username, email, password(required(fields, 'password')));
      return redirectWithSession('/', signToken(user.id));
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return invalid<AuthFailure>(
        { email: String(fields['email'] ?? ''), username: String(fields['username'] ?? ''), errors: error.body.errors },
        { status: error.status },
      );
    }
  });
