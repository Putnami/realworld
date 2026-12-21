import { module } from '@putnami/application';
import { provideRepository, repositoryToken } from '@putnami/database';
import { UserService } from './user.service';
import { identityMigrations, UsersTable } from './users.table';

export { conduitError } from './errors';
export { issueToken, jwtSecret, SESSION_COOKIE, userIdOfToken } from './tokens';
export type { AuthenticatedUser, Credentials, Registration, User, UserChanges } from './user.service';
export { UserService } from './user.service';

/** The identity module: its table and repository stay private, UserService is public. */
export const identityModule = () =>
  module('identity')
    .use(identityMigrations)
    .register(provideRepository(UsersTable, { visibility: 'private' }))
    .provide(UserService, { deps: [repositoryToken(UsersTable)], visibility: 'public' });
