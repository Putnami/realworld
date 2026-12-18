import { action } from '@putnami/web';
import { ConduitService } from '../../server/conduit';
import { attempt, requireViewer, signedIn, signedOut } from '../../server/web';

export default action()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) => {
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    if (form['intent'] === 'logout') return signedOut('/');
    const userId = requireViewer(ctx.user);
    const changes: Record<string, string> = {
      image: form['image'] ?? '',
      username: form['username'] ?? '',
      bio: form['bio'] ?? '',
      email: form['email'] ?? '',
    };
    if (form['password']) changes['password'] = form['password'];
    const { password: _password, ...values } = changes;
    const result = await attempt(() => conduit.updateUser(userId, changes), values);
    return result.ok
      ? signedIn(result.value.token, `/profile/${encodeURIComponent(result.value.username)}`)
      : result.failure;
  });
