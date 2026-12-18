import type { ProfileData } from '../lib/profile';
import { PAGE_SIZE, pageOf } from '../lib/view';
import { viewerIdOf } from './auth';
import { listArticles } from './articles';
import { ApiError } from './errors';
import { getProfile } from './users';

/** The data of a profile page: the user, and their articles or their favorites. */
export async function loadProfile(
  ctx: { user?: { sub?: string } | undefined; req: Request },
  username: string,
  tab: 'articles' | 'favorites',
): Promise<ProfileData> {
  const viewer = viewerIdOf(ctx);
  const url = new URL(ctx.req.url);
  let profile: Awaited<ReturnType<typeof getProfile>>;
  try {
    profile = await getProfile(username, viewer);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { profile: null, username, tab };
    throw error;
  }
  const page = pageOf(ctx.req.url);
  const { articles, articlesCount } = await listArticles(
    {
      ...(tab === 'articles' ? { author: username } : { favorited: username }),
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    },
    viewer,
  );
  return {
    profile: { username: profile.username, bio: profile.bio, image: profile.image, following: profile.following },
    isSelf: profile.id === viewer,
    loggedIn: viewer !== undefined,
    articles,
    articlesCount,
    page,
    tab,
    username,
    url: `${url.pathname}${url.search}`,
  };
}
