import { createHmac, timingSafeEqual } from 'node:crypto';

/** The HS256 secret: `JWT_SECRET` in production, a fixed development value otherwise. */
function secret(): string {
  return process.env['JWT_SECRET'] ?? 'conduit-development-secret-change-me';
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function sign(data: string): string {
  return createHmac('sha256', secret()).update(data).digest('base64url');
}

export interface TokenClaims {
  sub: string;
  username: string;
  exp: number;
}

/** Issues an HS256 JWT for the user. */
export function issueToken(userId: number, username: string): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const claims: TokenClaims = {
    sub: String(userId),
    username,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  const payload = b64url(JSON.stringify(claims));
  return `${header}.${payload}.${sign(`${header}.${payload}`)}`;
}

/** Verifies an HS256 JWT: its signature and its expiry. Returns its claims, or undefined. */
export function verifyToken(token: string): TokenClaims | undefined {
  const parts = token.split('.');
  if (parts.length !== 3) return undefined;
  const [header, payload, signature] = parts as [string, string, string];
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return undefined;
  try {
    const head = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
    if (head.alg !== 'HS256') return undefined;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as TokenClaims;
    if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) return undefined;
    if (typeof claims.sub !== 'string') return undefined;
    return claims;
  } catch {
    return undefined;
  }
}
