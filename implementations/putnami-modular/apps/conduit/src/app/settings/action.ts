import { action, invalid } from '@putnami/web';
import { IdentityService, type UserPatch } from 'identity';
import { clearSessionCookie, sessionCookie } from '../../server/auth';
import { formErrors, redirectWithCookie, requireViewerOrLogin } from '../../server/session';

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
    if (form.intent === 'logout') return redirectWithCookie('/', clearSessionCookie());
    const userId = requireViewerOrLogin(ctx);
    const patch: UserPatch = {
      image: form.image ?? '',
      username: form.username,
      bio: form.bio ?? '',
      email: form.email,
    };
    if (form.password) patch.password = form.password;
    try {
      const session = await identity.update(userId, patch);
      return redirectWithCookie(`/profile/${encodeURIComponent(session.username)}`, sessionCookie(session.token));
    } catch (error) {
      return invalid({ errors: formErrors(error) });
    }
  });
