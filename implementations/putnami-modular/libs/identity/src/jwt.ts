import { signHmacJwt } from '@putnami/application';

/** The HMAC key of the tokens: `JWT_SECRET`, with a development default. */
export const jwtSecret = (): string => process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

const TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 30;

export function signToken(userId: string): string {
  return signHmacJwt({ secret: jwtSecret(), claims: { sub: userId }, expiresIn: TOKEN_LIFETIME_SECONDS });
}

const encoder = new TextEncoder();

function base64UrlDecode(part: string): Uint8Array<ArrayBuffer> {
  const base64 = part
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(part.length / 4) * 4, '=');
  const bytes = atob(base64);
  const out = new Uint8Array(new ArrayBuffer(bytes.length));
  for (let i = 0; i < bytes.length; i++) out[i] = bytes.charCodeAt(i);
  return out;
}

/**
 * Verifies an HS256 token signed by `signToken` and returns its subject, or
 * undefined. The framework verifies the `Authorization` header itself; this
 * verifier serves the session cookie of the pages, which it does not read.
 */
export async function verifyToken(token: string): Promise<string | undefined> {
  const parts = token.split('.');
  if (parts.length !== 3) return undefined;
  const [header, payload, signature] = parts as [string, string, string];
  try {
    const head = JSON.parse(new TextDecoder().decode(base64UrlDecode(header))) as { alg?: string };
    if (head.alg !== 'HS256') return undefined;
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(jwtSecret()),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlDecode(signature),
      encoder.encode(`${header}.${payload}`),
    );
    if (!valid) return undefined;
    const claims = JSON.parse(new TextDecoder().decode(base64UrlDecode(payload))) as { sub?: string; exp?: number };
    if (typeof claims.exp !== 'number' || claims.exp * 1000 < Date.now()) return undefined;
    return typeof claims.sub === 'string' ? claims.sub : undefined;
  } catch {
    return undefined;
  }
}
