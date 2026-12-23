import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { IdentityService } from './identity.service';
import { identityMigrations, UsersTable } from './users.table';

export type { AuthenticatedUser, Registration, UserChanges, UserSummary } from './identity.service';
export { IdentityService } from './identity.service';
export { clearedSessionCookie, identityAuthentication, SESSION_COOKIE, sessionCookie, userIdOfToken } from './tokens';

/**
 * The identity domain: users, registration, login, passwords and tokens.
 * Its repository is private; other modules use IdentityService.
 */
export const identityModule = module('identity')
  .use(identityMigrations)
  .use(ownTables(UsersTable))
  .register(provideRepository(UsersTable, { visibility: 'private' }))
  .provide(IdentityService, { deps: [repositoryToken(UsersTable)] });
