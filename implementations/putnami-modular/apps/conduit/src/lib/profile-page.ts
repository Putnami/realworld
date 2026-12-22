import type { ArticleService } from 'articles';
import type { IdentityService } from 'identity';
import type { ProfileService } from 'profiles';
import type { ProfileData } from '../components/profile';
import { pageOf, window } from './pages';

/** The data of a profile page, its own articles or its favorites. */
export const loadProfile = async (
  services: { articles: ArticleService; profiles: ProfileService; identity: IdentityService },
  username: string,
  tab: ProfileData['tab'],
  url: string,
  viewer: string | undefined,
): Promise<ProfileData> => {
  const page = pageOf(new URL(url).searchParams.get('page'));
  const profile = await services.profiles.get(username, viewer);
  const filter = tab === 'favorites' ? { favorited: profile.username } : { author: profile.username };
  const list = await services.articles.list({ ...filter, ...window(page) }, viewer);
  const me = viewer ? ((await services.identity.byId(viewer))?.username ?? null) : null;
  return { profile, tab, page, ...list, me };
};
