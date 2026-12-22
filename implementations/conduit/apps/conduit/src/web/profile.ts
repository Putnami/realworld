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
  signedIn: boolean;
  blocked: boolean;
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
  const blocks = viewer ? await services.blocks.list(viewer) : [];
  return { ...base, profile, blocked: blocks.some((block) => block.username === profile.username), ...list };
}

/** Follows, unfollows, blocks or unblocks from a profile page, then reloads it. */
export async function actOnProfile(
  { profiles, blocks }: { profiles: ProfileService; blocks: BlockService },
  viewer: string | undefined,
  form: Record<string, string>,
  here: string,
) {
  if (!viewer) return redirect('/login', 303);
  const username = form['username'] ?? '';
  try {
    if (form['intent'] === 'block') await blocks.block(viewer, username);
    else if (form['intent'] === 'unblock') await blocks.unblock(viewer, username);
    else if (form['intent'] === 'unfollow') await profiles.unfollow(viewer, username);
    else await profiles.follow(viewer, username);
  } catch (error) {
    return invalid<FormFailure>({ errors: errorLines(error) });
  }
  return redirect(here, 303);
}
