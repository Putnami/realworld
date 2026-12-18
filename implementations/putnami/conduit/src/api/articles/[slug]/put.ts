import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, envelope, userIdOf } from '../../../server/http';

/** Update an article: only its author may. */
export default apiEndpoint()
  .params({ slug: String })
  .secure()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({
    article: await ctx.deps.conduit.updateArticle(
      userIdOf(ctx.user),
      ctx.params.slug,
      envelope(await ctx.body(), 'article'),
    ),
  }));
