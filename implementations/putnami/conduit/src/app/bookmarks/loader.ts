import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { currentUserId } from '../../server/auth';
import { bookmarks } from '../../server/conduit';
import { PAGE_SIZE, pageNumber } from '../../server/web';

export default loader(async (ctx) => {
  const userId = currentUserId(ctx);
  if (!userId) redirect('/login', 303);
  const page = pageNumber(ctx.req);
  const list = await bookmarks(userId, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  return { ...list, page, pageSize: PAGE_SIZE };
});
