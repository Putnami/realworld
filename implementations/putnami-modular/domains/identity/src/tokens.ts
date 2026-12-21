import { signHmacJwt, verifyHmacJwt } from '@putnami/application';

const DEV_SECRET = 'conduit-development-secret-change-me';

/** The HMAC key of the JWTs: `JWT_SECRET`, else a development key. */
export function jwtSecret(): string {
  return process.env['JWT_SECRET'] || DEV_SECRET;
}

/** The name of the httpOnly cookie that carries the token of a browser session. */
export const SESSION_COOKIE = 'session';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

/** Issues the token of a user. */
export function issueToken(userId: string): string {
  return signHmacJwt({ secret: jwtSecret(), claims: { sub: userId }, expiresIn: TOKEN_TTL_SECONDS });
}

/** The user id a token carries, when it verifies. */
export function userIdOfToken(token: string): string | undefined {
  const sub = verifyHmacJwt(token, { secret: jwtSecret() })?.['sub'];
  return typeof sub === 'string' ? sub : undefined;
}
