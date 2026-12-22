import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from 'identity';
import { ProfileService } from './profile.service';
import { BlocksTable, FollowsTable, profilesMigrations } from './profiles.tables';

export type { Block, BlockList, FollowChange, FollowListener, Profile, ProfileExport } from './profile.service';
export { ProfileService } from './profile.service';

/** The profiles module. */
export const profilesModule = () =>
  module('profiles')
    .require(UserService)
    .use(ownTables(FollowsTable, BlocksTable))
    .use(profilesMigrations)
    .register(provideRepository(FollowsTable, { visibility: 'private' }))
    .register(provideRepository(BlocksTable, { visibility: 'private' }))
    .provide(ProfileService, {
      deps: [UserService, repositoryToken(FollowsTable), repositoryToken(BlocksTable)],
      visibility: 'public',
    });
