import { redirect } from '@putnami/application';
import { viewerId } from '../auth/viewer';
import { orNotFound } from '../lib/page-errors';
import type { ProfileData } from '../ui/profile';
import type { UserService } from '../users/users.service';
import type { ArticleService } from './articles.service';

const PAGE_SIZE = 10;

type Ctx = {
  user?: { sub?: unknown } | undefined;
  params: { username: string };
  queryParams(): { page?: string | undefined };
};

/** The data of a profile tab: the user's articles, or the articles the user favorited. */
export async function loadProfile(
  users: UserService,
  articles: ArticleService,
  ctx: Ctx,
  tab: ProfileData['tab'],
): Promise<ProfileData> {
  const id = viewerId(ctx);
  const { username } = ctx.params;
  const profile = await orNotFound(() => users.profile(username, id));
  const page = Math.max(1, Number.parseInt(ctx.queryParams().page ?? '1', 10) || 1);
  const filter = tab === 'favorites' ? { favorited: profile.username } : { author: profile.username };
  const list = await articles.list({ ...filter, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }, id);
  const viewer = id ? await users.get(id) : undefined;
  return { profile, own: viewer?.username === profile.username, tab, page, list };
}

/** The follow and unfollow buttons of a profile. */
export async function followFromProfile(users: UserService, ctx: Ctx, intent: unknown, back: string) {
  const id = viewerId(ctx);
  if (!id) return redirect('/login', 303);
  await orNotFound(() => users.follow(id, ctx.params.username, intent === 'follow'));
  return redirect(back, 303);
}
