import { endpoint } from '@putnami/application';
import { checkEmail, envelope, requiredString } from '../../../domain/validation';
import { UserService } from '../../../users/users.service';

export default endpoint()
  .inject({ users: UserService })
  .handle(async (ctx) => {
    const input = envelope(await ctx.body(), 'user');
    const email = checkEmail(requiredString(input, 'email').trim());
    const password = requiredString(input, 'password');
    const user = await ctx.deps.users.login(email, password);
    return { user: ctx.deps.users.toCurrentUser(user) };
  });
