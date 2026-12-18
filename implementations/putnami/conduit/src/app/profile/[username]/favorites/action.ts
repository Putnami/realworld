import { action } from '@putnami/web';
import { ConduitService } from '../../../../server/conduit';
import { profileAction } from '../../../../server/profile-action';

export default action()
  .params({ username: String })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) =>
    profileAction(
      conduit,
      ctx.user,
      (await ctx.body<Record<string, string>>()) ?? {},
      `/profile/${encodeURIComponent(ctx.params.username)}/favorites`,
    ),
  );
