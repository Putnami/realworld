import { action, invalid } from '@putnami/web';
import { sessionCookie } from '../../server/auth';
import { signToken } from '../../server/jwt';
import { login } from '../../server/users';
import { formFields, messagesOf, redirectWithCookie } from '../../server/web';
import type { AuthFailure } from '../../lib/auth-form';

/** Signs in, keeps the token in an httpOnly cookie and goes home. */
export default action(async (ctx) => {
  const fields = await formFields(ctx);
  try {
    const user = await login(fields);
    return redirectWithCookie('/', sessionCookie(signToken(user.id, user.username)));
  } catch (error) {
    return invalid<AuthFailure>({ errors: messagesOf(error), email: fields['email'] ?? '' });
  }
});
