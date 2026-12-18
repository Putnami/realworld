import { action, invalid } from '@putnami/web';
import { sessionCookie } from '../../server/auth';
import { signToken } from '../../server/jwt';
import { register } from '../../server/users';
import { formFields, messagesOf, redirectWithCookie } from '../../server/web';
import type { AuthFailure } from '../../lib/auth-form';

/** Registers, signs the new user in and goes home. */
export default action(async (ctx) => {
  const fields = await formFields(ctx);
  try {
    const user = await register(fields);
    return redirectWithCookie('/', sessionCookie(signToken(user.id, user.username)));
  } catch (error) {
    return invalid<AuthFailure>({
      errors: messagesOf(error),
      username: fields['username'] ?? '',
      email: fields['email'] ?? '',
    });
  }
});
