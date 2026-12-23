import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { IdentityService } from 'identity';
import { FollowsTable, profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

export type { Profile } from './profile.service';
export { ProfileService } from './profile.service';

/** The profiles domain: profiles and follows, on top of the identity module's public service. */
export const profilesModule = module('profiles')
  .require(IdentityService)
  .use(profilesMigrations)
  .use(ownTables(FollowsTable))
  .register(provideRepository(FollowsTable, { visibility: 'private' }))
  .provide(ProfileService, { deps: [repositoryToken(FollowsTable), IdentityService] });
