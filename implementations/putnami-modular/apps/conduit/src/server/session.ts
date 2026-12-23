import { HttpResponse } from '@putnami/application';
import { clearedSessionCookie, sessionCookie } from 'identity';

/** Signs the browser in with the user's token and sends it to `to`. */
export const signedIn = (token: string, to = '/') =>
  HttpResponse.redirect(to, 303).pushHeader('Set-Cookie', sessionCookie(token));

export const signedOut = (to = '/') => HttpResponse.redirect(to, 303).pushHeader('Set-Cookie', clearedSessionCookie());
