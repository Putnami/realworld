import { module } from '@putnami/application';
import { Repository, repositoryToken } from '@putnami/database';
import { IdentityService } from 'identity';
import { FollowsTable, profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

export { type Profile, ProfileService } from './profile.service';

/** The profiles domain: the follows table and `ProfileService`, its only public provider. */
export const profilesModule = module('profiles')
  .require(IdentityService)
  .use(profilesMigrations)
  .provide(repositoryToken(FollowsTable), () => new Repository(FollowsTable), { visibility: 'private' })
  .provide(ProfileService, { deps: [IdentityService, repositoryToken(FollowsTable)], visibility: 'public' });
