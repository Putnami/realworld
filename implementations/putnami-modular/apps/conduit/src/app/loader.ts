import { redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import type { HomeData } from '../components/home';
import { pageOf, window } from '../lib/pages';

export default loader()
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const q = new URL(ctx.req.url).searchParams;
    const viewer = ctx.user?.sub;
    const page = pageOf(q.get('page'));
    if (q.get('feed') === 'following' && !viewer) throw redirect('/login');
    const following = q.get('feed') === 'following' && Boolean(viewer);
    const list =
      following && viewer ? await articles.feed(viewer, window(page)) : await articles.list(window(page), viewer);
    return {
      feed: following ? 'following' : 'global',
      tag: null,
      page,
      ...list,
      tags: await articles.tags(),
      signedIn: Boolean(viewer),
    };
  });
