import { redirect } from '@putnami/application';
import { Int, Optional } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import { PAGE_SIZE } from '../components/ArticleList';
import { viewerId } from '../http/request';
import { type FeedData, pageOf } from '../web/pages';

export default loader()
  .query({ feed: Optional(String), page: Optional(Int) })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<FeedData> => {
    const { feed, page: rawPage } = ctx.queryParams();
    const viewer = viewerId(ctx);
    const page = pageOf(rawPage);
    const window = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
    const following = feed === 'following';
    if (following && !viewer) throw redirect('/login');
    const [list, tags] = await Promise.all([
      following && viewer ? articles.feed(viewer, window) : articles.list(window, viewer),
      articles.allTags(),
    ]);
    return { ...list, page, tags, feed: following ? 'following' : 'global', tag: null, signedIn: viewer !== undefined };
  });
