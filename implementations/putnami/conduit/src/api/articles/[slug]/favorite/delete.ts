import { endpoint } from '@putnami/application';
import { favorite } from '../../../../server/conduit';
import { requireUser } from '../../../../server/http';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ article: await favorite(ctx.params.slug, requireUser(ctx), false) }));
