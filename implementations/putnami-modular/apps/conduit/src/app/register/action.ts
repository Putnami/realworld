import { action, invalid } from '@putnami/web';
import { IdentityService } from 'identity';
import { sessionCookie } from '../../server/auth';
import { formErrors, redirectWithCookie } from '../../server/session';

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const form = (await ctx.body<{ username?: string; email?: string; password?: string }>()) ?? {};
    try {
      const session = await identity.register(form);
      return redirectWithCookie('/', sessionCookie(session.token));
    } catch (error) {
      return invalid({ errors: formErrors(error), email: form.email ?? '', username: form.username ?? '' });
    }
  });
