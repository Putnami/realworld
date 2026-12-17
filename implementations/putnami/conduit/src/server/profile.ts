import { NotFoundException } from '@putnami/application';
import type { ProfileData } from '../components/Profile';
import { currentUserId } from './auth';
import { follow, listArticles, profile } from './conduit';
import { attempt, formFields, PAGE_SIZE, pageNumber, seeOther, viewer, type WebCtx } from './web';

export async function profileData(ctx: WebCtx, tab: ProfileData['tab']): Promise<ProfileData> {
  const username = ctx.params['username'] ?? '';
  const user = await viewer(ctx);
  const viewerId = user ? currentUserId(ctx) : undefined;
  const { value } = await attempt(() => profile(username, viewerId));
  if (!value) throw new NotFoundException(`No profile ${username}`);
  const page = pageNumber(ctx.req);
  const list = await listArticles(
    {
      author: tab === 'articles' ? username : undefined,
      favorited: tab === 'favorites' ? username : undefined,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    },
    viewerId,
  );
  return { profile: value, tab, page, pageSize: PAGE_SIZE, ...list, viewer: user?.username ?? null };
}

/** The follow button of a profile page. */
export async function profileAction(ctx: WebCtx) {
  const username = ctx.params['username'] ?? '';
  const here = new URL(ctx.req.url).pathname;
  const userId = currentUserId(ctx);
  if (!userId) return seeOther('/login');
  const { intent } = await formFields(ctx);
  if (intent === 'follow' || intent === 'unfollow') await attempt(() => follow(username, userId, intent === 'follow'));
  return seeOther(here);
}
