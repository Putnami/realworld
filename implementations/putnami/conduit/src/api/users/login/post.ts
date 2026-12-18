import { ConduitService } from '../../../server/conduit';
import { apiEndpoint, envelope } from '../../../server/http';

/** Login. */
export default apiEndpoint()
  .inject({ conduit: ConduitService })
  .handle(async (ctx) => ({ user: await ctx.deps.conduit.login(envelope(await ctx.body(), 'user')) }));
