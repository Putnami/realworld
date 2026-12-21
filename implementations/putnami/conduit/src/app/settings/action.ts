import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { redirectWithSession, requireViewer } from '../../auth/session';
import { DomainError } from '../../lib/errors';
import { password, required, requiredEmail } from '../../lib/input';
import { UserService } from '../../users/users.service';

export interface SettingsFailure {
  errors: Record<string, string[]>;
}

/** Updates the settings, then shows the profile; the `logout` intent signs out. */
export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    if (fields['intent'] === 'logout') return redirectWithSession('/', null);
    const id = requireViewer(ctx);
    try {
      const secret =
        typeof fields['password'] === 'string' && fields['password'] !== '' ? password(fields['password']) : undefined;
      const text = (name: string) => {
        const value = typeof fields[name] === 'string' ? (fields[name] as string).trim() : '';
        return value === '' ? null : value;
      };
      const user = await users.update(id, {
        username: required(fields, 'username').trim(),
        email: requiredEmail(fields),
        password: secret,
        bio: text('bio'),
        image: text('image'),
      });
      return redirect(`/profile/${encodeURIComponent(user.username)}`, 303);
    } catch (error) {
      if (!(error instanceof DomainError)) throw error;
      return invalid<SettingsFailure>({ errors: error.body.errors }, { status: error.status });
    }
  });
