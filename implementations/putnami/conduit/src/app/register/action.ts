import { Optional } from '@putnami/application';
import { action } from '@putnami/web';
import { signToken } from '../../auth/jwt';
import { formAction, redirectWithSession } from '../../auth/session';
import { unprocessable } from '../../domain/errors';
import { UserService } from '../../users/users.service';

export default action()
  .body({ username: Optional(String), email: Optional(String), password: Optional(String) })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const { username, email, password } = (await ctx.body()) ?? {};
    return formAction({ username: username ?? '', email: email ?? '' }, async () => {
      if (!username?.trim()) throw unprocessable('username', "can't be blank");
      if (!email?.trim()) throw unprocessable('email', "can't be blank");
      if (!password) throw unprocessable('password', "can't be blank");
      const user = await users.register(username.trim(), email.trim(), password);
      return redirectWithSession('/', signToken(user.id, user.username));
    });
  });
