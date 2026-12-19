import { createHmac, timingSafeEqual } from 'node:crypto';
import { type AuthStrategy, signHmacJwt } from '@putnami/application';

/** The HS256 key of the API tokens and of the session cookie. Set JWT_SECRET in production. */
export const JWT_SECRET = process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

/** The httpOnly cookie that holds the token of a signed-in browser. */
export const SESSION_COOKIE = 'conduit_token';

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

export function issueToken(user: { id: number; username: string }): string {
  return signHmacJwt({
    secret: JWT_SECRET,
    claims: { sub: String(user.id), username: user.username },
    expiresIn: TOKEN_LIFETIME_SECONDS,
  });
}

/** Verifies an HS256 token signed by {@link issueToken}; answers its claims, or undefined. */
export function verifyToken(token: string): Record<string, unknown> | undefined {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) return undefined;
  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString()) as { alg?: string };
    if (head.alg !== 'HS256') return undefined;
    const expected = createHmac('sha256', JWT_SECRET).update(`${header}.${payload}`).digest();
    const given = Buffer.from(signature, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, unknown>;
    if (typeof claims['exp'] !== 'number' || claims['exp'] * 1000 < Date.now()) return undefined;
    return claims;
  } catch {
    return undefined;
  }
}

function readCookie(header: string | null, name: string): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** Resolves the principal of a browser from its session cookie, for the server-rendered pages. */
export const sessionCookieStrategy: AuthStrategy = (ctx) => {
  const token = readCookie(ctx.req.headers.get('cookie'), SESSION_COOKIE);
  const claims = token ? verifyToken(token) : undefined;
  return claims ? { ...claims, sub: String(claims['sub']), token } : undefined;
};

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_LIFETIME_SECONDS}`;
}

export const clearedSessionCookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
