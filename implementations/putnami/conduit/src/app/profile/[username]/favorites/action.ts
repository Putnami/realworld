import { action } from '@putnami/web';
import { followFromProfile } from '../../../../articles/profile-page';
import { UserService } from '../../../../users/users.service';

/** Follows or unfollows the user of the profile. */
export default action()
  .params({ username: String })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const fields = ((await ctx.body()) ?? {}) as Record<string, unknown>;
    return followFromProfile(
      users,
      ctx,
      fields['intent'],
      `/profile/${encodeURIComponent(ctx.params.username)}/favorites`,
    );
  });
