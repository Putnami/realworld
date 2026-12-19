import { HttpResponse, redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { requireViewer } from '../../auth/current';
import { clearedSessionCookie } from '../../auth/jwt';
import { signIn } from '../../auth/session';
import { errorLines } from '../../lib/errors';
import type { FormFailure } from '../../ui/auth-form';
import { UserService } from '../../users/users.service';

export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const { intent, _csrf, password, ...fields } = (await ctx.body<Record<string, string>>()) ?? {};
    if (intent === 'logout') {
      return HttpResponse.redirect('/', 303).pushHeader('Set-Cookie', clearedSessionCookie);
    }
    if (!ctx.user) throw redirect('/login');
    try {
      const changes: Record<string, unknown> = { ...fields };
      if (password) changes['password'] = password;
      const user = await users.update(requireViewer(ctx), changes);
      return signIn(user.token, `/profile/${encodeURIComponent(user.username)}`);
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error), values: fields });
    }
  });
