import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { userIdOf } from '../../../auth';
import { PAGE_SIZE } from '../../../ui';

/** The articles of one tag. */
export default loader()
  .params({ tag: String })
  .query({ page: Optional(Int) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx) => {
    const viewer = userIdOf(ctx.user);
    const page = Math.max(ctx.queryParams().page ?? 1, 1);
    const tag = ctx.params.tag;
    const filters = { tag, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
    const [list, tags] = await Promise.all([articles.list(filters, viewer), articles.tags()]);
    return { ...list, tags, page, feed: 'tag', tag, signedIn: viewer !== undefined };
  });
