import { endpoint } from '@putnami/application';
import { currentUserId } from '../../../../server/auth';
import { comments } from '../../../../server/conduit';

export default endpoint()
  .params({ slug: String })
  .handle(async (ctx) => ({ comments: await comments(ctx.params.slug, currentUserId(ctx)) }));
