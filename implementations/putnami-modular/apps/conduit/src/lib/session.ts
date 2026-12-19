import { HttpResponse } from '@putnami/application';
import { SESSION_COOKIE } from 'identity';

const MAX_AGE = 60 * 60 * 24 * 30;

/** A 303 redirect that opens the session: the token goes in an httpOnly cookie. */
export function signedInRedirect(location: string, token: string): HttpResponse {
  const cookie = `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}`;
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', cookie);
}

/** A 303 redirect that closes the session. */
export function signedOutRedirect(location: string): HttpResponse {
  return HttpResponse.redirect(location, 303).pushHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
}
