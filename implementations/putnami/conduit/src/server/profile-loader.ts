import type { Principal } from '@putnami/application';
import type { ProfileData } from '../ui/ProfileView';
import type { ConduitService } from './conduit';
import { viewerIdOf } from './http';
import { loadFeed, orNotFound, pageNumber } from './web';

export async function loadProfile(
  conduit: ConduitService,
  user: Principal | undefined,
  username: string,
  tab: ProfileData['tab'],
  page: number | undefined,
): Promise<ProfileData> {
  const profile = await orNotFound(() => conduit.profile(username, viewerIdOf(user)));
  const filters = tab === 'favorites' ? { favorited: username } : { author: username };
  return { profile, feed: await loadFeed(conduit, user, filters, pageNumber(page)), tab };
}
