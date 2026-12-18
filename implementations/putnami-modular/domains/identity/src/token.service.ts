import { createHmac, timingSafeEqual } from 'node:crypto';
import { Config, Default, Env, useConfig } from '@putnami/runtime';

export const JwtConfig = Config('jwt', {
  secret: Env('JWT_SECRET', Default(String, 'conduit-development-secret-change-me')),
  ttlSeconds: Default(Number, 60 * 60 * 24 * 30),
});

export interface TokenClaims {
  sub: string;
  username: string;
  iat: number;
  exp: number;
}

const b64 = (data: string | Buffer) => Buffer.from(data).toString('base64url');

/**
 * Signs and verifies the HS256 tokens of the RealWorld API. The framework's
 * `hmacJwtStrategy` verifies them on requests; it has no signing counterpart.
 */
export class TokenService {
  private get secret(): string {
    return useConfig(JwtConfig).secret;
  }

  sign(user: { id: number; username: string }): string {
    const now = Math.floor(Date.now() / 1000);
    const claims: TokenClaims = {
      sub: String(user.id),
      username: user.username,
      iat: now,
      exp: now + useConfig(JwtConfig).ttlSeconds,
    };
    const head = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64(JSON.stringify(claims));
    const sig = createHmac('sha256', this.secret).update(`${head}.${body}`).digest('base64url');
    return `${head}.${body}.${sig}`;
  }

  verify(token: string | undefined | null): TokenClaims | undefined {
    return verifyToken(token, this.secret);
  }
}

export function verifyToken(token: string | undefined | null, secret: string): TokenClaims | undefined {
  if (!token) return undefined;
  const parts = token.split('.');
  if (parts.length !== 3) return undefined;
  const [head, body, sig] = parts as [string, string, string];
  const expected = createHmac('sha256', secret).update(`${head}.${body}`).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
  try {
    const header = JSON.parse(Buffer.from(head, 'base64url').toString());
    if (header.alg !== 'HS256') return undefined;
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString()) as TokenClaims;
    if (typeof claims.exp !== 'number' || claims.exp < Date.now() / 1000) return undefined;
    return claims;
  } catch {
    return undefined;
  }
}
