import { authenticate, hmacJwtStrategy, signHmacJwt } from '@putnami/application';

/** The HMAC key of the tokens; set JWT_SECRET in production. */
export const JWT_SECRET = process.env['JWT_SECRET'] ?? 'conduit-development-secret-change-me-in-production';

/** The httpOnly cookie that carries the token of a signed-in browser. */
export const SESSION_COOKIE = 'session';

const THIRTY_DAYS = 30 * 24 * 3600;

/** Signs the token of a user: its subject is the user id. */
export function signToken(userId: string): string {
  return signHmacJwt({ secret: JWT_SECRET, claims: { sub: userId }, expiresIn: THIRTY_DAYS });
}

/** `Authorization: Token <jwt>` (the RealWorld scheme), `Bearer <jwt>`, or the session cookie of the pages. */
export const identity = authenticate({
  anyOf: [
    hmacJwtStrategy({ secret: JWT_SECRET, scheme: 'Token', cookie: SESSION_COOKIE }),
    hmacJwtStrategy({ secret: JWT_SECRET }),
  ],
});

/** The Set-Cookie value that signs a browser in, or out with an empty token. */
export function sessionCookie(token: string | null): string {
  const base = `${SESSION_COOKIE}=${token ?? ''}; Path=/; HttpOnly; SameSite=Lax`;
  return token ? `${base}; Max-Age=${THIRTY_DAYS}` : `${base}; Max-Age=0`;
}
