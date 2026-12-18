import { module } from '@putnami/application';
import { IdentityService } from './identity.service';
import { TokenService } from './token.service';
import { UsersRepository } from './users.repository';
import { identityMigrations } from './users.table';

/**
 * Users, registration, login, password hashing and tokens. The users table and
 * its repository stay private to the module.
 */
export const identityModule = () =>
  module('identity')
    .use(identityMigrations)
    .provide(UsersRepository, { visibility: 'private' })
    .provide(TokenService, { visibility: 'public' })
    .provide(IdentityService, { deps: [UsersRepository, TokenService], visibility: 'public' });
