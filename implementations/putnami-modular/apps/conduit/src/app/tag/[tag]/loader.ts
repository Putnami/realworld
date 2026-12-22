import { loader } from '@putnami/web';
import { ArticleService } from 'articles';
import type { HomeData } from '../../../components/home';
import { pageOf, window } from '../../../lib/pages';

export default loader()
  .params({ tag: String })
  .inject({ articles: ArticleService })
  .handle(async ({ articles }, ctx): Promise<HomeData> => {
    const viewer = ctx.user?.sub;
    const page = pageOf(new URL(ctx.req.url).searchParams.get('page'));
    const tag = ctx.params.tag;
    const list = await articles.list({ tag, ...window(page) }, viewer);
    return { feed: 'tag', tag, page, ...list, tags: await articles.tags(), signedIn: Boolean(viewer) };
  });
