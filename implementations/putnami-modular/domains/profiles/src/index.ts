import { module } from '@putnami/application';
import { provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from 'identity';
import { FollowsTable, profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

export type { Profile } from './profile.service';
export { ProfileService } from './profile.service';

/** The profiles module: it needs identity's public UserService, and keeps its follows table private. */
export const profilesModule = () =>
  module('profiles')
    .require(UserService)
    .use(profilesMigrations)
    .register(provideRepository(FollowsTable, { visibility: 'private' }))
    .provide(ProfileService, { deps: [UserService, repositoryToken(FollowsTable)], visibility: 'public' });
