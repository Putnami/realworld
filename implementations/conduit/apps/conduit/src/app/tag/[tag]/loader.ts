import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from '../../../articles';
import { PAGE_SIZE } from '../../../components/ArticleList';
import { viewerId } from '../../../http/request';
import { type FeedData, pageOf } from '../../../web/pages';

export default loader()
  .params({ tag: String })
  .query({ page: Optional(Int) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<FeedData> => {
    const viewer = viewerId(ctx);
    const page = pageOf(ctx.queryParams().page);
    const tag = ctx.params.tag;
    const [list, tags] = await Promise.all([
      articles.list({ tag, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer),
      articles.allTags(),
    ]);
    return { ...list, page, tags, feed: 'tag', tag, signedIn: viewer !== undefined };
  });
