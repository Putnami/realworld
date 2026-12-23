import { action } from '@putnami/web';
import { redirectWithSession, signToken } from '../../auth';
import { formAction, formFields } from '../../lib';
import { UserService } from '../../users';

/** Signs up: creates the user, sets the session cookie and goes home, or shows the errors. */
export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = await formFields(ctx.body());
    return formAction(async () => {
      const user = await users.register(fields);
      return redirectWithSession('/', signToken(user.id));
    });
  });
