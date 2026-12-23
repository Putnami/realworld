import { OneOf, Optional, redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { userIdOf } from '../../../auth';
import { UserService } from '../../../users';

/** Follows or unfollows the user of the profile. */
export default action()
  .params({ username: String })
  .body({ intent: OneOf('follow', 'unfollow'), returnTo: Optional(String) })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const id = userIdOf(ctx.user);
    if (!id) return redirect('/login', 303);
    const { intent, returnTo } = await ctx.body();
    const profile = await users.follow(ctx.params.username, id, intent === 'follow');
    const back =
      returnTo?.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : `/profile/${encodeURIComponent(profile.username)}`;
    return redirect(back, 303);
  });
