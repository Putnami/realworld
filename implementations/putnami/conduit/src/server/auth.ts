import { type AuthStrategy, authenticate, hmacJwtStrategy } from '@putnami/application';

/** The HS256 key of the tokens; set JWT_SECRET in production. */
export const jwtSecret = (): string => process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

/** The httpOnly cookie that holds the frontend session's token. */
export const SESSION_COOKIE = 'conduit_session';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;
const encoder = new TextEncoder();

const base64url = (bytes: Uint8Array | string): string =>
  Buffer.from(typeof bytes === 'string' ? encoder.encode(bytes) : bytes).toString('base64url');

const hmacKey = (secret: string) =>
  crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);

/** Signs an HS256 JWT: @putnami/application verifies these tokens but has no signer. */
export async function signToken(user: { id: number; username: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(
    JSON.stringify({ sub: String(user.id), username: user.username, iat: now, exp: now + TOKEN_TTL_SECONDS }),
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(jwtSecret()),
    encoder.encode(`${header}.${payload}`),
  );
  return `${header}.${payload}.${base64url(new Uint8Array(signature))}`;
}

/** Verifies a token this app signed and returns its claims, or undefined. */
export async function verifyToken(token: string): Promise<{ sub: string; username?: string } | undefined> {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) return undefined;
  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString()) as { alg?: string };
    if (head.alg !== 'HS256') return undefined;
    const ok = await crypto.subtle.verify(
      'HMAC',
      await hmacKey(jwtSecret()),
      Buffer.from(signature, 'base64url'),
      encoder.encode(`${header}.${payload}`),
    );
    if (!ok) return undefined;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      sub?: string;
      username?: string;
      exp?: number;
    };
    if (!claims.sub || !claims.exp || claims.exp < Date.now() / 1000) return undefined;
    return { sub: claims.sub, username: claims.username };
  } catch {
    return undefined;
  }
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** The frontend session: the token in the httpOnly cookie, for pages only, never for /api. */
const sessionCookieStrategy: AuthStrategy = async (ctx) => {
  const url = new URL(ctx.req.url);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return undefined;
  const token = readCookie(ctx.req.headers.get('cookie'), SESSION_COOKIE);
  if (!token) return undefined;
  const claims = await verifyToken(token);
  return claims ? { ...claims, token } : undefined;
};

/** API clients send `Authorization: Token <jwt>`; the browser sends the session cookie. */
export const identity = () =>
  authenticate({ anyOf: [hmacJwtStrategy({ secret: jwtSecret(), scheme: 'Token' }), sessionCookieStrategy] });

export const sessionCookie = (token: string): string =>
  `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}`;

export const clearSessionCookie = (): string => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
