import { IdentityService } from 'identity';
import { action, invalid } from '@putnami/web';
import { Session } from '../../lib/session';
import { type Fields, field, messagesOf, seeOther } from '../../lib/web';

export interface SettingsFailure {
  errors: string[];
}

/** Update the settings through the identity domain, or log out. */
export default action()
  .inject({ session: Session, identity: IdentityService })
  .handle(async ({ session, identity }, ctx) => {
    const fields = ((await ctx.body<Fields>()) ?? {}) as Fields;
    if (field(fields, 'intent') === 'logout') return seeOther('/', 'clear');
    const userId = session.userId();
    if (!userId) return seeOther('/login');

    const password = field(fields, 'password');
    try {
      const user = await identity.update(userId, {
        image: field(fields, 'image'),
        username: field(fields, 'username'),
        bio: field(fields, 'bio'),
        email: field(fields, 'email'),
        ...(password !== '' ? { password } : {}),
      });
      return seeOther(`/profile/${encodeURIComponent(user.username)}`, { token: user.token });
    } catch (error) {
      return invalid<SettingsFailure>({ errors: messagesOf(error) });
    }
  });
