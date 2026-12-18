import { redirect } from '@putnami/application';
import type { HomeData } from '../lib/home';
import { PAGE_SIZE, pageOf } from '../lib/view';
import { viewerIdOf } from './auth';
import { listArticles, listTags } from './articles';

/** The data of the home page, for the global feed, the followed authors' feed or one tag. */
export async function loadHome(
  ctx: { user?: { sub?: string } | undefined; req: Request },
  tag?: string,
): Promise<HomeData> {
  const url = new URL(ctx.req.url);
  const viewer = viewerIdOf(ctx);
  const following = !tag && url.searchParams.get('feed') === 'following';
  if (following && viewer === undefined) throw redirect('/login', 303);
  const page = pageOf(ctx.req.url);
  const { articles, articlesCount } = await listArticles(
    { feed: following, tag, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
    viewer,
  );
  return {
    articles,
    articlesCount,
    page,
    tags: await listTags(),
    loggedIn: viewer !== undefined,
    feed: tag ? 'tag' : following ? 'following' : 'global',
    tag,
    url: `${url.pathname}${url.search}`,
  };
}
