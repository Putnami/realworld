import { redirect } from '@putnami/application';
import { action, OneOf, Optional } from '@putnami/web';
import { ProfileService } from 'profiles';
import { safePath } from '../../../lib/format';

/** Follows or unfollows the user of the profile. */
export default action()
  .params({ username: String })
  .body({ intent: OneOf('follow', 'unfollow'), returnTo: Optional(String) })
  .inject({ profiles: ProfileService })
  .handle(async ({ profiles }, ctx) => {
    const userId = ctx.user?.sub;
    if (!userId) return redirect('/login', 303);
    const { intent, returnTo } = await ctx.body();
    if (intent === 'follow') await profiles.follow(userId, ctx.params.username);
    else await profiles.unfollow(userId, ctx.params.username);
    return redirect(safePath(returnTo, `/profile/${encodeURIComponent(ctx.params.username)}`), 303);
  });
