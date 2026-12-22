import { redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import type { ArticlePage, ArticleService } from 'articles';
import type { Profile, ProfileService } from 'profiles';
import { PAGE_SIZE } from '../components/ArticleList';
import type { FormFailure } from '../lib/view';
import { pageOf } from './pages';
import { errorLines } from './session';

export interface ProfilePageData extends ArticlePage {
  profile: Profile | null;
  tab: 'articles' | 'favorites';
  page: number;
  isSelf: boolean;
  /** Whether the viewer blocks this user. */
  blocked: boolean;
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
  const id = profile && viewer ? await services.profiles.idOf(username) : undefined;
  const blocked = viewer && id ? await services.profiles.hasBlocked(viewer, id) : false;
  if (!profile) return { ...base, blocked, profile: null, articles: [], articlesCount: 0 };
  const filter = tab === 'articles' ? { author: username } : { favorited: username };
  const list = await services.articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
  return { ...base, blocked, profile, ...list };
}

/** Follows, unfollows, blocks or unblocks from a profile page, then reloads it. */
export async function actOnProfile(
  profiles: ProfileService,
  viewer: string | undefined,
  form: Record<string, string>,
  here: string,
) {
  if (!viewer) return redirect('/login', 303);
  const username = form['username'] ?? '';
  try {
    switch (form['intent']) {
      case 'follow':
        await profiles.follow(viewer, username);
        break;
      case 'unfollow':
        await profiles.unfollow(viewer, username);
        break;
      case 'block':
        await profiles.block(viewer, username);
        break;
      case 'unblock':
        await profiles.unblock(viewer, username);
        break;
      default:
        return invalid<FormFailure>({ errors: ['intent is unknown'] });
    }
    return redirect(here, 303);
  } catch (error) {
    return invalid<FormFailure>({ errors: errorLines(error) });
  }
}
