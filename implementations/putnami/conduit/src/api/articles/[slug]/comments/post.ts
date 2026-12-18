import { ConduitService } from '../../../../server/conduit';
import { apiEndpoint, created, envelope, userIdOf } from '../../../../server/http';

/** Comment on an article. */
export default apiEndpoint()
  .params({ slug: String })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) =>
    created({
      comment: await ctx.deps.conduit.addComment(
        userIdOf(ctx.user),
        ctx.params.slug,
        envelope(await ctx.body(), 'comment'),
      ),
    }),
  );
