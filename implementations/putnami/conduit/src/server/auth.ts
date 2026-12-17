import type { AuthStrategy, HttpRequestContext } from '@putnami/application';
import { verifyToken } from './jwt';

/** The httpOnly cookie that holds the web session's JWT. */
export const SESSION_COOKIE = 'conduit_session';

/** The raw token of a request: `Authorization: Token <jwt>` (or `Bearer`), else the session cookie. */
export function requestToken(ctx: HttpRequestContext): string | undefined {
  const header = ctx.req.headers.get('authorization');
  if (header) {
    const match = /^(?:Token|Bearer)\s+(\S+)$/i.exec(header.trim());
    return match?.[1];
  }
  const cookies = ctx.req.headers.get('cookie') ?? '';
  for (const part of cookies.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** Resolves `ctx.user` from the request's JWT; `sub` is the user id. */
export const conduitTokenStrategy: AuthStrategy = (ctx) => {
  const token = requestToken(ctx);
  if (!token) return undefined;
  const claims = verifyToken(token);
  if (!claims) return undefined;
  return { sub: claims.sub, username: claims.username, token, kind: 'user' };
};

/** The id of the authenticated user, when one is. */
export function currentUserId(ctx: { user?: Record<string, unknown> }): number | undefined {
  const sub = ctx.user?.sub;
  return typeof sub === 'string' ? Number(sub) : undefined;
}
