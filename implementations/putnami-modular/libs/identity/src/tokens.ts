import { authenticate, hmacJwtStrategy, signHmacJwt, verifyHmacJwt } from '@putnami/application';

/** The cookie that carries the JWT of a signed-in browser. */
export const SESSION_COOKIE = 'conduit_session';

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30;

const secret = () => process.env['JWT_SECRET'] || 'conduit-development-secret-change-me';

export const signToken = (userId: string) =>
  signHmacJwt({ secret: secret(), claims: { sub: userId }, expiresIn: TOKEN_TTL_SECONDS });

export const userIdOfToken = (token: string): string | undefined => {
  const sub = verifyHmacJwt(token, { secret: secret() })?.['sub'];
  return typeof sub === 'string' ? sub : undefined;
};

/**
 * Resolves `ctx.user` from `Authorization: Token <jwt>` (the API) or from the
 * session cookie (the pages). `ctx.user.sub` is the user id.
 */
export const identityAuthentication = () =>
  authenticate({ anyOf: [hmacJwtStrategy({ secret: secret(), scheme: 'Token', cookie: SESSION_COOKIE })] });

export const sessionCookie = (token: string) =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}`;

export const clearedSessionCookie = () => `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
