import { endpoint } from '@putnami/application';
import { follow } from '../../../../server/conduit';
import { requireUser } from '../../../../server/http';

export default endpoint()
  .params({ username: String })
  .handle(async (ctx) => ({ profile: await follow(ctx.params.username, requireUser(ctx), false) }));
