import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { BlockService } from '../blocks';
import { UserService } from '../identity';
import { FollowsTable, profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

export type { FollowChange, FollowListener, Profile } from './profile.service';
export { ProfileService } from './profile.service';

/** The profiles module. */
export const profilesModule = () =>
  module('profiles')
    .require(UserService)
    .require(BlockService)
    .use(ownTables(FollowsTable))
    .use(profilesMigrations)
    .register(provideRepository(FollowsTable, { visibility: 'private' }))
    .provide(ProfileService, {
      deps: [UserService, BlockService, repositoryToken(FollowsTable)],
      visibility: 'public',
    });
