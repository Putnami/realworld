import { authenticate, hmacJwtStrategy, signHmacJwt } from '@putnami/application';

/** The HMAC key of the JWTs: JWT_SECRET in production, a fixed development key otherwise. */
export const JWT_SECRET = process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

/** The httpOnly cookie that carries the same JWT for the server-rendered pages. */
export const SESSION_COOKIE = 'conduit_session';

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

/** Signs the token of a user: its subject is the user id. */
export function signToken(userId: number): string {
  return signHmacJwt({ secret: JWT_SECRET, claims: { sub: String(userId) }, expiresIn: TOKEN_LIFETIME_SECONDS });
}

/**
 * Resolves `ctx.user` from `Authorization: Token <jwt>` (the RealWorld scheme), `Authorization: Bearer <jwt>`,
 * or the session cookie of the pages.
 */
export const identity = () =>
  authenticate({
    anyOf: [
      hmacJwtStrategy({ secret: JWT_SECRET, scheme: 'Token', cookie: SESSION_COOKIE }),
      hmacJwtStrategy({ secret: JWT_SECRET }),
    ],
  });

/** The id of the authenticated user, from the principal `ctx.user`. */
export function userIdOf(user: { sub?: unknown } | undefined | null): number | undefined {
  const id = Number(user?.sub);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

/** The raw token the request authenticated with, to echo it back in the user payload. */
export function tokenOf(req: Request): string {
  const header = req.headers.get('authorization') ?? '';
  const match = /^(?:Token|Bearer)\s+(.+)$/i.exec(header);
  if (match?.[1]) return match[1].trim();
  const cookie = req.headers.get('cookie') ?? '';
  const found = cookie.split(/;\s*/).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return found ? decodeURIComponent(found.slice(SESSION_COOKIE.length + 1)) : '';
}
