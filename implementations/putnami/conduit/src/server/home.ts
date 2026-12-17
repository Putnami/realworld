import { redirect } from '@putnami/application';
import type { HomeData } from '../components/Home';
import { currentUserId } from './auth';
import { listArticles, tags } from './conduit';
import { PAGE_SIZE, pageNumber, type WebCtx } from './web';

/** The data of the home page: the global feed, the viewer's feed or a tag's articles. */
export async function homeData(ctx: Pick<WebCtx, 'req' | 'user'>, tag?: string): Promise<HomeData> {
  const viewerId = currentUserId(ctx);
  const following = !tag && new URL(ctx.req.url).searchParams.get('feed') === 'following';
  if (following && !viewerId) redirect('/login', 303);
  const page = pageNumber(ctx.req);
  const list = await listArticles(
    { tag, feedOf: following ? viewerId : undefined, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
    viewerId,
  );
  return {
    feed: tag ? 'tag' : following ? 'following' : 'global',
    tag,
    page,
    pageSize: PAGE_SIZE,
    articles: list.articles,
    articlesCount: list.articlesCount,
    tags: await tags(20),
    signedIn: Boolean(viewerId),
  };
}
