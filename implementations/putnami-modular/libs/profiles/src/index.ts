import { module } from '@putnami/application';
import { IdentityService } from 'identity';
import { ProfileService } from './profiles.service';
import { FollowRepository, profilesMigrations } from './tables';

export type { Profile } from './profiles.service';
export { ProfileService } from './profiles.service';

/**
 * The profiles domain: public profiles and follows. It reads users only through
 * the identity domain's `IdentityService`, which the application provides.
 */
export const profilesModule = module('profiles')
  .require(IdentityService)
  .use(profilesMigrations)
  .provide(FollowRepository, { visibility: 'private' })
  .provide(ProfileService, { deps: [IdentityService, FollowRepository], visibility: 'public' });
