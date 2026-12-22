import { HttpResponse } from '@putnami/application';
import { SESSION_COOKIE } from 'identity';

const MAX_AGE = 60 * 60 * 24 * 30;

/** A redirect that stores the session token in an httpOnly cookie. */
export const signedIn = (token: string, to = '/') =>
  HttpResponse.redirect(to, 303).pushHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}`,
  );

/** A redirect that clears the session cookie. */
export const signedOut = (to = '/') =>
  HttpResponse.redirect(to, 303).pushHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
