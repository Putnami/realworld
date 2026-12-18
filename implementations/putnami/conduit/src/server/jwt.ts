import { createHmac, timingSafeEqual } from 'node:crypto';

const SECRET = process.env['JWT_SECRET'] ?? 'conduit-development-secret-change-me';
const LIFETIME_SECONDS = 60 * 60 * 24 * 30;

export const jwtSecret = SECRET;

const b64url = (data: string | Buffer) => Buffer.from(data).toString('base64url');

/** Signs an HS256 JWT for a user: the token `hmacJwtStrategy` verifies. */
export function signToken(userId: number, username: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ sub: String(userId), username, iat: now, exp: now + LIFETIME_SECONDS }));
  const signature = createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${signature}`;
}

/** Verifies an HS256 JWT and returns its user id, or undefined. */
export function verifyToken(token: string): number | undefined {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) return undefined;
  const expected = createHmac('sha256', SECRET).update(`${header}.${payload}`).digest();
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub?: string; exp?: number };
    if (!claims.sub || !claims.exp || claims.exp < Date.now() / 1000) return undefined;
    const id = Number(claims.sub);
    return Number.isInteger(id) ? id : undefined;
  } catch {
    return undefined;
  }
}
