import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { IdentityService } from 'identity';
import { FollowsTable, profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

export type { Profile } from './profile.service';
export { ProfileService } from './profile.service';

/** The profiles domain: follows are private, ProfileService is public; it needs identity's public service. */
export const profilesModule = module('profiles')
  .require(IdentityService)
  .use(ownTables(FollowsTable))
  .use(profilesMigrations)
  .register(provideRepository(FollowsTable, { visibility: 'private' }))
  .provide(ProfileService, { deps: [IdentityService, repositoryToken(FollowsTable)], visibility: 'public' });
