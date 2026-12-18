import { type AuthStrategy, HttpException } from '@putnami/application';
import { verifyToken } from 'identity';

export const SESSION_COOKIE = 'jwt';

/** The pages keep the same JWT in an httpOnly cookie; the API reads `Authorization: Token`. */
export function cookieTokenStrategy(secret: string): AuthStrategy {
  return (ctx) => {
    const header = ctx.req.headers.get('cookie') ?? '';
    const token = header
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
      ?.slice(SESSION_COOKIE.length + 1);
    const claims = verifyToken(token ? decodeURIComponent(token) : undefined, secret);
    return claims ? { sub: claims.sub, username: claims.username } : undefined;
  };
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

interface WithUser {
  user?: { sub?: unknown } | undefined;
}

/** The id of the signed-in user, when the request carries a valid token. */
export function viewerId(ctx: WithUser): number | undefined {
  const sub = Number(ctx.user?.sub);
  return Number.isInteger(sub) && sub > 0 ? sub : undefined;
}

/** The id of the signed-in user, or the RealWorld 401 answer. */
export function requireViewer(ctx: WithUser): number {
  const id = viewerId(ctx);
  if (id === undefined) throw new HttpException({ errors: { token: ['is missing'] } }, 401);
  return id;
}
