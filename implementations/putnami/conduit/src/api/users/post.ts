import { endpoint, json } from '@putnami/application';
import { envelope, requiredString } from '../../domain/validation';
import { UserService } from '../../users/users.service';

export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'user');
    const username = requiredString(input, 'username');
    const email = requiredString(input, 'email');
    const password = requiredString(input, 'password');
    const user = await ctx.deps.users.register(username.trim(), email.trim(), password);
    return json({ user: ctx.deps.users.toCurrentUser(user) }, { status: 201 });
  });
