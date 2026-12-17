import { endpoint } from '@putnami/application';
import { currentUserId } from '../../../server/auth';
import { article } from '../../../server/conduit';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ article: await article(ctx.params.slug, currentUserId(ctx)) }));
