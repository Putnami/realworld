import { redirect } from '@putnami/application';
import { action } from '@putnami/web';
import { type ArticleList, ArticleService } from 'articles';
import { pageOf } from 'kernel';
import { type Profile, ProfileService } from 'profiles';
import { PAGE_SIZE } from '../lib/format';
import { backTo, orNotFound, toLogin } from './forms';
import { intOf, queryOf, userIdOf } from './request';

export interface ProfileData extends ArticleList {
  profile: Profile;
  tab: 'articles' | 'favorites';
  page: number;
}

export async function profileData(
  profiles: ProfileService,
  articles: ArticleService,
  ctx: { req: Request; user?: unknown; params: Record<string, string> },
  tab: ProfileData['tab'],
): Promise<ProfileData> {
  const username = decodeURIComponent(ctx.params['username'] as string);
  const viewerId = userIdOf(ctx);
  const profile = await orNotFound(profiles.get(username, viewerId));
  const page = Math.max(1, Math.floor(intOf(queryOf(ctx).get('page')) ?? 1));
  const filters = tab === 'articles' ? { author: username } : { favorited: username };
  const list = await articles.list(filters, pageOf(PAGE_SIZE, (page - 1) * PAGE_SIZE), viewerId);
  return { ...list, profile, tab, page };
}

/** The action of the profile pages: follow or unfollow the user, favorite an article of the list. */
export const profileAction = () =>
  action()
    .inject({ profiles: ProfileService, articles: ArticleService })
    .handle(async ({ profiles, articles }, ctx) => {
      const userId = userIdOf(ctx);
      if (!userId) return toLogin();
      const username = decodeURIComponent(ctx.params['username'] as string);
      const { intent, slug } = (await ctx.body<{ intent?: string; slug?: string }>()) ?? {};
      if (intent === 'follow') await profiles.follow(userId, username);
      if (intent === 'unfollow') await profiles.unfollow(userId, username);
      if (slug && intent === 'favorite') await articles.favorite(userId, slug);
      if (slug && intent === 'unfavorite') await articles.unfavorite(userId, slug);
      return redirect(backTo(ctx.req as unknown as Request, `/profile/${encodeURIComponent(username)}`), 303);
    });
