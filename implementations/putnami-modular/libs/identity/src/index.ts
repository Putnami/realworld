import { type AuthStrategy, authenticate, hmacJwtStrategy, module } from '@putnami/application';
import { Repository, repositoryToken } from '@putnami/database';
import { IdentityService } from './identity.service';
import { jwtSecret, verifyToken } from './jwt';
import { identityMigrations, UsersTable } from './users.table';

export { conduitError, type ErrorBody, errorMessages } from './errors';
export {
  type AuthUser,
  type Credentials,
  IdentityService,
  type Registration,
  type User,
  type UserUpdate,
} from './identity.service';

/** The cookie the pages keep the session token in. */
export const SESSION_COOKIE = 'conduit_session';

/** Reads the session token from the httpOnly cookie of the pages. */
const sessionCookieStrategy: AuthStrategy = async (ctx) => {
  const cookies = ctx.req.headers.get('cookie') ?? '';
  const match = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(cookies);
  if (!match?.[1]) return undefined;
  const sub = await verifyToken(decodeURIComponent(match[1]));
  return sub ? { sub } : undefined;
};

/**
 * Resolves `ctx.user` from `Authorization: Token <jwt>` (the API), then from
 * the session cookie (the pages). Prepend it to `http()`.
 */
export const identityAuthentication = () =>
  authenticate({ anyOf: [hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token' }), sessionCookieStrategy] });

/** The identity domain: its table, its migrations, and `IdentityService`, its only public provider. */
export const identityModule = module('identity')
  .use(identityMigrations)
  .provide(repositoryToken(UsersTable), () => new Repository(UsersTable), { visibility: 'private' })
  .provide(IdentityService, { deps: [repositoryToken(UsersTable)], visibility: 'public' });
