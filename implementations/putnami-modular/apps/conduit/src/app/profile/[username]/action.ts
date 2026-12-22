import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { ProfileService } from 'profiles';
import { field } from '../../../lib/forms';

export default action()
  .params({ username: String })
  .inject({ profiles: ProfileService })
  .handle(async ({ profiles }, ctx) => {
    const id = ctx.user?.sub;
    if (!id) return redirect('/login', 303);
    const form = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    const username = ctx.params.username;
    if (field(form, 'intent') === 'unfollow') await profiles.unfollow(id, username);
    else await profiles.follow(id, username);
    const back = field(form, 'back');
    return redirect(
      back.startsWith('/') && !back.startsWith('//') ? back : `/profile/${encodeURIComponent(username)}`,
      303,
    );
  });
