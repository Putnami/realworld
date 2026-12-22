import { module } from '@putnami/application';
import { ownTables, provideRepository, repositoryToken } from '@putnami/database';
import { IdentityService } from './identity.service';
import { UsersTable, identityMigrations } from './users.table';

export { domainError, fieldErrors } from './errors';
export type { AuthUser, PublicUser, RegisterInput, UpdateInput } from './identity.service';
export { IdentityService } from './identity.service';
export { SESSION_COOKIE, jwtSecret } from './token';

/** The identity domain: the users table is private, IdentityService is its public face. */
export const identityModule = module('identity')
  .use(ownTables(UsersTable))
  .use(identityMigrations)
  .register(provideRepository(UsersTable, { visibility: 'private' }))
  .provide(IdentityService, { deps: [repositoryToken(UsersTable)], visibility: 'public' });
