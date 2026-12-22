import { redirect } from '@putnami/application';
import { action, invalid } from '@putnami/web';
import { viewerId } from '../../http/request';
import { UserService } from '../../identity';
import type { FormFailure } from '../../lib/view';
import { errorLines, signInRedirect, signOutRedirect } from '../../web/session';

export default action()
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    if (form['intent'] === 'logout') return signOutRedirect('/');
    const id = viewerId(ctx);
    if (!id) return redirect('/login', 303);
    if (form['intent'] === 'delete') {
      try {
        await users.delete(id, form['deletePassword']);
      } catch (error) {
        return invalid<FormFailure>({ errors: errorLines(error) });
      }
      return signOutRedirect('/');
    }
    const changes: Record<string, string> = {
      image: form['image'] ?? '',
      username: form['username'] ?? '',
      bio: form['bio'] ?? '',
      email: form['email'] ?? '',
    };
    if (form['password']) changes['password'] = form['password'];
    try {
      const user = await users.update(id, changes);
      return signInRedirect(`/profile/${encodeURIComponent(user.username)}`, user.token);
    } catch (error) {
      return invalid<FormFailure>({ errors: errorLines(error) });
    }
  });
