import { endpoint, json } from '@putnami/application';
import { password, required, requiredEmail, wrapped } from '../../lib/input';
import { UserService } from '../../users/users.service';

/** POST /api/users: registers an account. */
export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const fields = wrapped(await ctx.body(), 'user');
    const username = required(fields, 'username').trim();
    const email = requiredEmail(fields);
    const secret = password(required(fields, 'password'));
    const user = await ctx.deps.users.register(username, email, secret);
    return json({ user: ctx.deps.users.toAuthUser(user) }, { status: 201 });
  });
