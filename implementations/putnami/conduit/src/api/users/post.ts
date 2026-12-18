import { ConduitService } from '../../server/conduit';
import { apiEndpoint, created, envelope } from '../../server/http';

/** Register. */
export default apiEndpoint()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => created({ user: await ctx.deps.conduit.register(envelope(await ctx.body(), 'user')) }));
