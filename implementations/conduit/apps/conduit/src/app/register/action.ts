import { action, invalid } from '@putnami/web';
import { UserService } from '../../identity';
import type { FormFailure } from '../../lib/view';
import { errorLines, signInRedirect } from '../../web/session';

export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    try {
      const user = await users.register({
        username: form['username'],
        email: form['email'],
        password: form['password'],
      });
      return signInRedirect('/', user.token);
    } catch (error) {
      return invalid<FormFailure>({
        errors: errorLines(error),
        values: { username: form['username'] ?? '', email: form['email'] ?? '' },
      });
    }
  });
