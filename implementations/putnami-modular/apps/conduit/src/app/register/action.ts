import { action } from '@putnami/web';
import { IdentityService } from 'identity';
import { field, formErrors } from '../../lib/forms';
import { signedIn } from '../../lib/session';

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const form = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    const values = { username: field(form, 'username'), email: field(form, 'email') };
    try {
      const user = await identity.register({ ...values, password: field(form, 'password') });
      return signedIn(user.token);
    } catch (error) {
      return formErrors(error, values);
    }
  });
