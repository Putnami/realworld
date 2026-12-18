import { module } from '@putnami/application';
import { IdentityService } from 'identity';
import { FollowsRepository } from './follows.repository';
import { profilesMigrations } from './follows.table';
import { ProfileService } from './profile.service';

/** Profiles and follows. Requires the identity domain's public IdentityService. */
export const profilesModule = () =>
  module('profiles')
    .require(IdentityService)
    .use(profilesMigrations)
    .provide(FollowsRepository, { visibility: 'private' })
    .provide(ProfileService, { deps: [FollowsRepository, IdentityService], visibility: 'public' });
