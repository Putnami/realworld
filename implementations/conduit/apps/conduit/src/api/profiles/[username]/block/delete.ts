import { endpoint } from '@putnami/application';
import { BlockService } from '../../../../blocks';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ username: String })
  .secure()
  .csrfExempt()
  .inject({ blocks: BlockService })
  .handle(async (ctx) => {
    await ctx.deps.blocks.unblock(signedInId(ctx), ctx.params.username);
  });
