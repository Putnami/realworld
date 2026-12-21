import { Optional } from '@putnami/database';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles/articles.service';
import { viewerId } from '../../../auth/viewer';
import { PAGE_SIZE } from '../../../ui/article-preview';
import type { HomeData } from '../../../ui/home';

/** `/tag/:tag`: the articles of one tag, `?page=N` paged. */
export default loader()
  .params({ tag: String })
  .query({ page: Optional(String) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const viewer = viewerId(ctx);
    const page = Math.max(1, Number.parseInt(ctx.queryParams().page ?? '1', 10) || 1);
    const [list, tags] = await Promise.all([
      articles.list({ tag: ctx.params.tag, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer),
      articles.tags(),
    ]);
    return { tab: 'tag', tag: ctx.params.tag, page, list, tags, signedIn: viewer !== null };
  });
