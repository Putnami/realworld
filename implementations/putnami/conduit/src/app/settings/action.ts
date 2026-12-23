import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { redirectWithSession, userIdOf } from '../../auth';
import { formAction, formFields } from '../../lib';
import { type UserChanges, UserService } from '../../users';

/** Updates the settings and shows the profile, or signs out with `intent=logout`. */
export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = await formFields(ctx.body());
    if (fields['intent'] === 'logout') return redirectWithSession('/', null);
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    return formAction(async () => {
      const changes: UserChanges = {
        username: fields['username'],
        email: fields['email'],
        bio: fields['bio'] ?? '',
        image: fields['image'] ?? '',
      };
      if (fields['password']) changes.password = fields['password'];
      const user = await users.update(id, changes);
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    });
  });
