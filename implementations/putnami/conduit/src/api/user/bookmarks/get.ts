import { endpoint } from '@putnami/application';
import { bookmarks } from '../../../server/conduit';
import { intParam, requireUser } from '../../../server/http';

export default endpoint().handle(async (ctx) => {
  const userId = requireUser(ctx);
  const query = new URL(ctx.req.url).searchParams;
  return bookmarks(userId, { limit: intParam(query.get('limit')), offset: intParam(query.get('offset')) });
});
