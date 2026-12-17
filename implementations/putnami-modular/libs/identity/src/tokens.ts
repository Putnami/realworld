import { createHmac, timingSafeEqual } from 'node:crypto';
import { Config, Default, Env, Int, Sensitive, useConfig } from '@putnami/runtime';

/** The signing configuration of the tokens: `JWT_SECRET` in production. */
export const AuthConfig = Config('auth', {
  jwtSecret: Sensitive(Env('JWT_SECRET', Default(String, 'conduit-development-secret'))),
  tokenTtlSeconds: Default(Int, 60 * 60 * 24 * 30),
});

const b64url = (data: Buffer | string) => Buffer.from(data).toString('base64url');

/** Signs and verifies the HS256 JSON Web Tokens the API hands out. */
export class TokenService {
  private secret(): string {
    return useConfig(AuthConfig).jwtSecret;
  }

  sign(userId: string, username: string): string {
    const now = Math.floor(Date.now() / 1000);
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64url(
      JSON.stringify({ sub: userId, username, iat: now, exp: now + useConfig(AuthConfig).tokenTtlSeconds }),
    );
    const signature = createHmac('sha256', this.secret()).update(`${header}.${payload}`).digest('base64url');
    return `${header}.${payload}.${signature}`;
  }

  /** The user id the token was signed for, or `undefined` when it is malformed, forged or expired. */
  verify(token: string): string | undefined {
    const parts = token.split('.');
    if (parts.length !== 3) return undefined;
    const [header, payload, signature] = parts as [string, string, string];
    const expected = createHmac('sha256', this.secret()).update(`${header}.${payload}`).digest();
    const given = Buffer.from(signature, 'base64url');
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
    try {
      const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { sub?: unknown; exp?: unknown };
      if (typeof claims.sub !== 'string') return undefined;
      if (typeof claims.exp === 'number' && claims.exp < Math.floor(Date.now() / 1000)) return undefined;
      return claims.sub;
    } catch {
      return undefined;
    }
  }
}
