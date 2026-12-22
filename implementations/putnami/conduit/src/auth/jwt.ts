import { signHmacJwt, verifyHmacJwt } from '@putnami/application';

/** The HMAC key of the API tokens; the strategy of src/main.ts and the signer share it. */
export const JWT_SECRET = process.env['JWT_SECRET'] ?? 'conduit-development-secret-change-me';

/** The cookie that carries the token for the server-rendered pages. */
export const SESSION_COOKIE = 'jwtToken';

const ONE_WEEK = 7 * 24 * 3600;

export const signToken = (userId: string, username: string) =>
  signHmacJwt({ secret: JWT_SECRET, claims: { sub: userId, username }, expiresIn: ONE_WEEK });

export const userIdOf = (token: string): string | undefined => {
  const sub = verifyHmacJwt(token, { secret: JWT_SECRET })?.['sub'];
  return typeof sub === 'string' ? sub : undefined;
};
