import { action } from '@putnami/web';
import { ConduitService } from '../../../server/conduit';
import { feedAction, selfUrl } from '../../../server/feed-action';

export default action()
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx) =>
    feedAction(conduit, ctx.user, await ctx.body<Record<string, string>>(), selfUrl(ctx.req as unknown as Request)),
  );
