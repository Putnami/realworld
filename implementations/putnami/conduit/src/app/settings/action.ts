import { action, invalid } from '@putnami/web';
import { clearSessionCookie, sessionCookie } from '../../server/auth';
import { signToken } from '../../server/jwt';
import { updateUser } from '../../server/users';
import { formFields, messagesOf, redirectWithCookie, requireViewer } from '../../server/web';

export interface SettingsFailure {
  errors: string[];
}

/** Updates the profile, or signs out. */
export default action(async (ctx) => {
  const fields = await formFields(ctx);
  if (fields['intent'] === 'logout') return redirectWithCookie('/', clearSessionCookie());
  const id = requireViewer(ctx);
  const changes: Record<string, unknown> = {
    image: fields['image'] ?? '',
    username: fields['username'] ?? '',
    bio: fields['bio'] ?? '',
    email: fields['email'] ?? '',
  };
  if (fields['password']) changes['password'] = fields['password'];
  try {
    const user = await updateUser(id, changes);
    return redirectWithCookie(
      `/profile/${encodeURIComponent(user.username)}`,
      sessionCookie(signToken(user.id, user.username)),
    );
  } catch (error) {
    return invalid<SettingsFailure>({ errors: messagesOf(error) });
  }
});
