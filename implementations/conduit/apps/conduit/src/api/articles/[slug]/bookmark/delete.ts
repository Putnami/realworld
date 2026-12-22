import { endpoint } from '@putnami/application';
import { BookmarkService } from '../../../../bookmarks';
import { signedInId } from '../../../../http/request';

export default endpoint()
  .params({ slug: String })
  .secure()
  .csrfExempt()
  .inject({ bookmarks: BookmarkService })
  .handle(async (ctx) => {
    await ctx.deps.bookmarks.remove(signedInId(ctx), ctx.params.slug);
  });
