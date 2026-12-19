import { NotFoundException } from '@putnami/application';
import type { ArticlePage, ArticleService } from 'articles';
import { errorMessages } from 'identity';
import type { Profile, ProfileService } from 'profiles';
import { PAGE_SIZE } from '../lib/format';

export interface ProfileData extends ArticlePage {
  profile: Profile;
  tab: 'articles' | 'favorites';
  page: number;
  own: boolean;
  signedIn: boolean;
}

/** A profile and one page of its articles, or of the articles it favorited. */
export async function loadProfile(
  deps: { profiles: ProfileService; articles: ArticleService },
  viewer: { id: string | undefined; username: string | undefined },
  username: string,
  tab: ProfileData['tab'],
  page: number,
): Promise<ProfileData> {
  let profile: Profile;
  try {
    profile = await deps.profiles.get(username, viewer.id);
  } catch (error) {
    if (errorMessages(error)) throw new NotFoundException('No such profile');
    throw error;
  }
  const filter = tab === 'articles' ? { author: profile.username } : { favorited: profile.username };
  const list = await deps.articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, viewer.id);
  return { ...list, profile, tab, page, own: viewer.username === profile.username, signedIn: viewer.id !== undefined };
}
