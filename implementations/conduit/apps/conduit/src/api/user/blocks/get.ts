import { endpoint } from '@putnami/application';
import { BlockService } from '../../../blocks';
import { signedInId } from '../../../http/request';

export default endpoint()
  .secure()
  .inject({ blocks: BlockService })
  .handle(async (ctx) => {
    const blocks = await ctx.deps.blocks.list(signedInId(ctx));
    return { blocks, blocksCount: blocks.length };
  });
