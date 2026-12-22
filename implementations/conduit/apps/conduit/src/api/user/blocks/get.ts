import { endpoint } from '@putnami/application';
import { BlockService } from '../../../blocks';
import { signedInId } from '../../../http/request';

export default endpoint()
  .secure()
  .inject({ blocks: BlockService })
  .handle(async (ctx) => ctx.deps.blocks.list(signedInId(ctx)));
