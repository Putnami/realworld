import { Optional } from '@putnami/application';
import { action } from '@putnami/web';
import { signToken } from '../../auth/jwt';
import { formAction, redirectWithSession } from '../../auth/session';
import { unprocessable } from '../../domain/errors';
import { checkEmail } from '../../domain/validation';
import { UserService } from '../../users/users.service';

export default action()
  .body({ email: Optional(String), password: Optional(String) })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const { email = '', password = '' } = (await ctx.body()) ?? {};
    return formAction({ email: email ?? '' }, async () => {
      if (!email?.trim()) throw unprocessable('email', "can't be blank");
      if (!password) throw unprocessable('password', "can't be blank");
      const user = await users.login(checkEmail(email.trim()), password);
      return redirectWithSession('/', signToken(user.id, user.username));
    });
  });
