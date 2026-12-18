import { Int, Optional, redirect } from '@putnami/application';
import { loader } from '@putnami/web';
import { ConduitService } from '../server/conduit';
import { viewerIdOf } from '../server/http';
import { loadFeed, pageNumber } from '../server/web';
import type { HomeData } from '../ui/Home';

/** The home page: the global feed, or the signed-in user's feed with `?feed=following`. */
export default loader()
  .query({ feed: Optional(String), page: Optional(Int) })
  .inject({ conduit: ConduitService })
  .handle(async ({ conduit }, ctx): Promise<HomeData> => {
    const { feed, page } = ctx.queryParams();
    const following = feed === 'following';
    if (following && viewerIdOf(ctx.user) === null) throw redirect('/login', 303);
    const [articles, tags] = await Promise.all([
      loadFeed(conduit, ctx.user, { following }, pageNumber(page)),
      conduit.tags(),
    ]);
    return { feed: articles, tags, tab: following ? 'following' : 'global' };
  });
