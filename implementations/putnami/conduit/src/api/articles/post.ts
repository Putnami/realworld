import { ConduitService } from '../../server/conduit';
import { apiEndpoint, created, envelope, userIdOf } from '../../server/http';

/** Create an article. */
export default apiEndpoint()
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) =>
    created({
      article: await ctx.deps.conduit.createArticle(userIdOf(ctx.user), envelope(await ctx.body(), 'article')),
    }),
  );
