import { module } from '@putnami/application';
import { IdentityService } from './identity.service';
import { PasswordHasher } from './passwords';
import { identityMigrations, UserRepository } from './tables';
import { TokenService } from './tokens';

export type { AuthenticatedUser, LoginInput, RegisterInput, UpdateInput, User } from './identity.service';
export { IdentityService } from './identity.service';
export { AuthConfig } from './tokens';

/**
 * The identity domain: users, registration, login, password hashing and tokens.
 * Its table, repository and hasher stay private; `IdentityService` is its public contract.
 */
export const identityModule =
  module('identity')
    .use(identityMigrations)
    .provide(UserRepository, { visibility: 'private' })
    .provide(PasswordHasher, { visibility: 'private' })
    .provide(TokenService, { visibility: 'private' })
    .provide(IdentityService, { deps: [UserRepository, PasswordHasher, TokenService], visibility: 'public' });
