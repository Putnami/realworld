import type { ArticleService } from 'articles';
import type { ProfileService } from 'profiles';
import type { ProfilePageData } from '../components/ProfileView';
import { viewerId } from './auth';
import { listData, pageNumber, paging } from './lists';
import { notFoundOn } from './not-found';

/** The data of `/profile/:username` and `/profile/:username/favorites`. */
export async function loadProfilePage(
  services: { articles: ArticleService; profiles: ProfileService },
  ctx: { user?: { sub?: unknown } | undefined; req: { url: string } },
  username: string,
  page: string | undefined,
  tab: 'articles' | 'favorites',
): Promise<ProfilePageData> {
  const viewer = viewerId(ctx);
  const profile = await notFoundOn(services.profiles.get(username, viewer));
  const n = pageNumber(page);
  const filter = tab === 'favorites' ? { favorited: profile.username } : { author: profile.username };
  const viewerName = viewer ? (await services.profiles.byUserIds([viewer])).get(viewer)?.username : undefined;
  const url = new URL(ctx.req.url);
  return {
    profile,
    list: listData(await services.articles.list(filter, paging(n), viewer), n),
    tab,
    isSelf: viewerName === profile.username,
    signedIn: viewer !== undefined,
    path: url.pathname + url.search,
  };
}
