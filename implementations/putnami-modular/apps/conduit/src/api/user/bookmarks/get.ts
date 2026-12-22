import { endpoint } from '@putnami/application';
import { BookmarkService } from 'bookmarks';
import { numberParam, searchOf, userId } from '../../../lib/request';

export default endpoint()
  .secure()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    const q = searchOf(ctx);
    return ctx.deps.bookmarks.list(userId(ctx), {
      limit: numberParam(q.get('limit')),
      offset: numberParam(q.get('offset')),
    });
  });
