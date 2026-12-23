import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { pageOf } from 'kernel';
import { intOf, queryOf, requireUserId } from '../../../server/request';

export default endpoint()
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const q = queryOf(ctx);
    return ctx.deps.bookmarks.list(requireUserId(ctx), pageOf(intOf(q.get('limit')), intOf(q.get('offset'))));
  });
