import { redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import type { ArticlePage, ArticleService } from '../articles';
import type { BlockService } from '../blocks';
import { PAGE_SIZE } from '../components/ArticleList';
import type { FormFailure } from '../lib/view';
import type { Profile, ProfileService } from '../profiles';
import { pageOf } from './pages';
import { errorLines } from './session';

export interface ProfilePageData extends ArticlePage {
  profile: Profile | null;
  tab: 'articles' | 'favorites';
  page: number;
  isSelf: boolean;
  /** Whether the viewer blocked this user. */
  blocked: boolean;
  signedIn: boolean;
}

/** The data of a profile page: the profile and the author's or the favorited articles. */
export async function profilePageData(
  services: { profiles: ProfileService; articles: ArticleService; blocks: BlockService },
  username: string,
  tab: ProfilePageData['tab'],
  rawPage: number | undefined,
  viewer: string | undefined,
  viewerName: string | undefined,
): Promise<ProfilePageData> {
  const page = pageOf(rawPage);
  const base = { tab, page, isSelf: viewerName === username, signedIn: viewer !== undefined };
  const profile = await services.profiles.profile(username, viewer).catch(() => null);
  if (!profile) return { ...base, profile: null, blocked: false, articles: [], articlesCount: 0 };
  const filter = tab === 'articles' ? { author: username } : { favorited: username };
  const list = await services.articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer);
  const userId = viewer && (await services.profiles.idOf(username));
  const blocked = viewer && userId ? await services.blocks.hasBlocked(viewer, userId) : false;
  return { ...base, profile, blocked, ...list };
}

/** Follows, unfollows, blocks or unblocks from a profile page, then reloads it; a refusal stays on the page. */
export async function actOnProfile(
  { profiles, blocks }: { profiles: ProfileService; blocks: BlockService },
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
        return redirect(here, 303);
      case 'unfollow':
        await profiles.unfollow(viewer, username);
        return redirect(here, 303);
      case 'block':
        await blocks.block(viewer, username);
        return redirect(here, 303);
      case 'unblock':
        await blocks.unblock(viewer, username);
        return redirect(here, 303);
      default:
        return invalid<FormFailure>({ errors: ['intent is unknown'] });
    }
  } catch (error) {
    return invalid<FormFailure>({ errors: errorLines(error) });
  }
}
