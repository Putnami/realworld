import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { IdentityService, type UserChanges } from 'identity';
import { failed, toLogin } from '../../server/forms';
import { userIdOf } from '../../server/request';
import { signedOut } from '../../server/session';

interface SettingsForm {
  intent?: string;
  image?: string;
  username?: string;
  bio?: string;
  email?: string;
  password?: string;
}

export default action()
  .inject({ identity: IdentityService })
  .handle(async ({ identity }, ctx) => {
    const form = (await ctx.body<SettingsForm>()) ?? {};
    if (form.intent === 'logout') return signedOut('/');
    const userId = userIdOf(ctx);
    if (!userId) return toLogin();
    const changes: UserChanges = {
      image: form.image ?? '',
      username: form.username ?? '',
      bio: form.bio ?? '',
      email: form.email ?? '',
    };
    if (form.password) changes.password = form.password;
    try {
      const user = await identity.update(userId, changes);
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    } catch (error) {
      return failed(error, {
        image: form.image ?? '',
        username: form.username ?? '',
        bio: form.bio ?? '',
        email: form.email ?? '',
      });
    }
  });
