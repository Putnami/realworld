import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { viewerOf } from '../../../auth/viewer';
import { UserService } from '../../../users/users.service';

export default action()
  .params({ username: String })
  .body({ intent: String })
  .inject({ users: UserService })
  .handle(async ({ users }, ctx) => {
    const viewerId = viewerOf(ctx);
    if (!viewerId) return redirect('/login', 303);
    const { intent } = await ctx.body();
    await users.follow(viewerId, ctx.params.username, intent === 'follow');
    return redirect(`/profile/${encodeURIComponent(ctx.params.username)}`, 303);
  });
