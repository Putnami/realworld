import { NotFoundException } from '@putnami/application';
import type { ArticlePreview, ArticleService } from '../articles/articles.service';
import { pageNumber } from '../articles/home.query';
import { AppError } from '../lib/errors';
import { PAGE_SIZE } from '../ui/format';
import type { Profile, UserService } from './users.service';

export interface ProfileData {
  profile: Profile;
  tab: 'articles' | 'favorites';
  page: number;
  articles: ArticlePreview[];
  articlesCount: number;
  viewer: string | null;
}

/** The data of a profile page: the user, and a page of their articles or of the articles they favorited. */
export async function loadProfile(
  users: UserService,
  articles: ArticleService,
  viewer: number | undefined,
  username: string,
  tab: ProfileData['tab'],
  page?: string,
): Promise<ProfileData> {
  let profile: Profile;
  try {
    profile = await users.profile(username, viewer);
  } catch (error) {
    if (error instanceof AppError && error.status === 404) throw new NotFoundException('profile');
    throw error;
  }
  const n = pageNumber(page);
  const filter = tab === 'articles' ? { author: username } : { favorited: username };
  const result = await articles.list({ ...filter, limit: PAGE_SIZE, offset: (n - 1) * PAGE_SIZE }, viewer);
  const viewerName = viewer === undefined ? null : (await users.current(viewer)).username;
  return { profile, tab, page: n, ...result, viewer: viewerName };
}
