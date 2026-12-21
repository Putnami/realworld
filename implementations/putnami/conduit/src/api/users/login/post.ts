import { endpoint } from '@putnami/application';
import { required, requiredEmail, wrapped } from '../../../lib/input';
import { UserService } from '../../../users/users.service';

/** POST /api/users/login: exchanges credentials for a token. */
export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'user');
    const email = requiredEmail(fields);
    const secret = required(fields, 'password');
    const user = await ctx.deps.users.login(email, secret);
    return { user: ctx.deps.users.toAuthUser(user) };
  });
