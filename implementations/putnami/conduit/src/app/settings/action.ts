import { action, invalid } from '@putnami/web';
import { currentUserId } from '../../server/auth';
import { updateUser } from '../../server/conduit';
import { attempt, formFields, seeOther } from '../../server/web';

export interface SettingsFailure {
  errors: Record<string, string[]>;
  fields: Record<string, string>;
}

export default action(async (ctx) => {
  const fields = await formFields(ctx);
  if (fields['intent'] === 'logout') return seeOther('/', { token: null });

  const userId = currentUserId(ctx);
  if (!userId) return seeOther('/login');
  const input: Record<string, string> = {
    image: fields['image'] ?? '',
    username: fields['username'] ?? '',
    bio: fields['bio'] ?? '',
    email: fields['email'] ?? '',
  };
  if (fields['password']) input['password'] = fields['password'];
  const result = await attempt(() => updateUser(userId, input));
  if (!result.value) return invalid<SettingsFailure>({ errors: result.errors ?? {}, fields: input });
  return seeOther(`/profile/${encodeURIComponent(result.value.username)}`, { token: result.value.token });
});
