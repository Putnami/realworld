import { endpoint } from '@putnami/application';
import { BlockService } from '../../../../blocks';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ blocks: BlockService })
  .handle(async (ctx) => ({ block: await ctx.deps.blocks.block(signedInId(ctx), ctx.params.username) }));
