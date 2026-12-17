import { endpoint } from '@putnami/application';
import { bookmark } from '../../../../server/conduit';
import { requireUser } from '../../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ bookmark: await bookmark(ctx.params.slug, requireUser(ctx)) }));
