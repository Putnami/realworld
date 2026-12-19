import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { viewerId } from '../../../auth/current';
import { UserService } from '../../../users/users.service';

export default action()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const id = viewerId(ctx);
    if (id === undefined) throw redirect('/login');
    const form = (await ctx.body<Record<string, string>>()) ?? {};
    await users.follow(id, ctx.params.username, form['intent'] === 'follow');
    return redirect(`/profile/${encodeURIComponent(ctx.params.username)}`, 303);
  });
