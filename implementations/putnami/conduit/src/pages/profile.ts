import type { ArticleService } from '../articles/articles.service';
import { PAGE_SIZE } from '../components/ArticleList';
import type { ProfileData } from '../components/ProfileView';
import type { UserService } from '../users/users.service';

/** The data of a profile page, its articles or its favorites. */
export async function loadProfile(
  articles: ArticleService,
  users: UserService,
  viewerId: string | undefined,
  username: string,
  tab: ProfileData['tab'],
  pageNumber: number | null | undefined,
): Promise<ProfileData> {
  const viewer = await users.byId(viewerId);
  const profile = await users.profile(username, viewer?.id);
  const page = Math.max(pageNumber ?? 1, 1);
  const list = await articles.list(
    {
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      ...(tab === 'favorites' ? { favorited: username } : { author: username }),
    },
    viewer?.id,
  );
  return { ...list, profile, isSelf: viewer?.username === profile.username, signedIn: !!viewer, tab, page };
}
