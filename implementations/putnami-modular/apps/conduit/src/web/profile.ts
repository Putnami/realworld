import { redirect } from '@putnami/application';
import type { ArticleService } from 'articles';
import type { Profile, ProfileService } from 'profiles';
import { PAGE_SIZE } from '../components/ArticleList';
import { pageOf } from './pages';
import type { ArticlePage } from 'articles';

export interface ProfilePageData extends ArticlePage {
  profile: Profile | null;
  tab: 'articles' | 'favorites';
  page: number;
  isSelf: boolean;
  signedIn: boolean;
}

/** The data of a profile page: the profile and the author's or the favorited articles. */
export async function profilePageData(
  services: { profiles: ProfileService; articles: ArticleService },
  username: string,
  tab: ProfilePageData['tab'],
  rawPage: number | undefined,
  viewer: string | undefined,
  viewerName: string | undefined,
): Promise<ProfilePageData> {
  const page = pageOf(rawPage);
  const base = { tab, page, isSelf: viewerName === username, signedIn: viewer !== undefined };
  const profile = await services.profiles.profile(username, viewer).catch(() => null);
  if (!profile) return { ...base, profile: null, articles: [], articlesCount: 0 };
  const filter = tab === 'articles' ? { author: username } : { favorited: username };
  const list = await services.articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
  return { ...base, profile, ...list };
}

/** Follows or unfollows from a profile page, then reloads it. */
export async function followFromProfile(
  profiles: ProfileService,
  viewer: string | undefined,
  form: Record<string, string>,
  here: string,
) {
  if (!viewer) return redirect('/login', 303);
  const username = form['username'] ?? '';
  if (form['intent'] === 'unfollow') await profiles.unfollow(viewer, username);
  else await profiles.follow(viewer, username);
  return redirect(here, 303);
}
