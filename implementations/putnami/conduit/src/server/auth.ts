import { type AuthStrategy, authenticate, hmacJwtStrategy } from '@putnami/application';
import { jwtSecret, verifyToken } from './jwt';

/** The httpOnly cookie that carries the web session's JWT. */
export const SESSION_COOKIE = 'conduit_token';

export function readCookie(header: string | null | undefined, name: string): string | undefined {
  for (const part of (header ?? '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

/** The web session: the same JWT, read from the httpOnly cookie. */
const cookieStrategy: AuthStrategy = (ctx) => {
  const token = readCookie(ctx.req.headers.get('cookie'), SESSION_COOKIE);
  const id = token ? verifyToken(token) : undefined;
  return id === undefined ? undefined : { sub: String(id), token };
};

/** `Authorization: Token <jwt>` for the API (and `Bearer`), the session cookie for the pages. */
export const identity = () =>
  authenticate({
    anyOf: [
      hmacJwtStrategy({ secret: jwtSecret, scheme: 'Token' }),
      hmacJwtStrategy({ secret: jwtSecret }),
      cookieStrategy,
    ],
  });

/** The signed-in user's id, from the principal `authenticate()` resolved. */
export function viewerIdOf(ctx: { user?: { sub?: string } | undefined }): number | undefined {
  const id = Number(ctx.user?.sub);
  return ctx.user?.sub && Number.isInteger(id) ? id : undefined;
}

export const sessionCookie = (token: string) =>
  `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;

export const clearSessionCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
