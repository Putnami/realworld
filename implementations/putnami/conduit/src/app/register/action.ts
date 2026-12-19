import { action, invalid } from '@putnami/web';
import { signIn } from '../../auth/session';
import { errorLines } from '../../lib/errors';
import type { FormFailure } from '../../ui/auth-form';
import { UserService } from '../../users/users.service';

export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    try {
      const user = await users.register(form);
      return signIn(user.token);
    } catch (error) {
      const { password: _password, _csrf, ...values } = form;
      return invalid<FormFailure>({ errors: errorLines(error), values });
    }
  });
