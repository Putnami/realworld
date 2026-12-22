import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from './user.service';
import { identityMigrations, UsersTable } from './users.table';

export { conduitError } from './errors';
export { issueToken, jwtSecret, SESSION_COOKIE, userIdOfToken } from './tokens';
export { atomically } from './transaction';
export type {
  AuthenticatedUser,
  Credentials,
  Registration,
  User,
  UserChanges,
  UserDeletedListener,
} from './user.service';
export { UserService } from './user.service';

/** The identity module. */
export const identityModule = () =>
  module('identity')
    .use(ownTables(UsersTable))
    .use(identityMigrations)
    .register(provideRepository(UsersTable, { visibility: 'private' }))
    .provide(UserService, { deps: [repositoryToken(UsersTable)], visibility: 'public' });
