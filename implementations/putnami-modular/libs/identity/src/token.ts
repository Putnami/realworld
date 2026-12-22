import { signHmacJwt } from '@putnami/application';

/** The HMAC secret of the session tokens: JWT_SECRET in production, a development key otherwise. */
export const jwtSecret = (): string => process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

export const SESSION_COOKIE = 'conduit_session';

export const signToken = (userId: string): string =>
  signHmacJwt({ secret: jwtSecret(), claims: { sub: userId }, expiresIn: 60 * 60 * 24 * 30 });
